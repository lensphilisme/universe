/* deep-local-92 Mars return window pricing honesty
 * (local only, headless; owner device verdict governs).
 *
 * Deep-local-91 left: "window pricing underprices the
 * correction chain 22-55% on some epochs; 2027-07-01 and
 * 2031-01-01 presses exhaust the tank / miss Earth."
 * Audit of universe-guidance.js marsReturnCmd found the
 * priced plan was not the flown plan, five stacked ways:
 *
 * 1. Mirrored asymptote. Periapsis velocity direction was
 *    e x h = -Q (perifocal), so escapePlan rotated the
 *    escape asymptote the wrong way as v-infinity grew.
 *    Periapsis direction itself barely rotates during the
 *    wait (<=2 deg in 212 d, measured) — the 91 header's
 *    rotation theory was wrong; periapsis ALTITUDE
 *    oscillates 400 -> 1,700-2,800 km under solar tide.
 * 2. Impulsive Oberth fiction. Pricing assumed an
 *    impulsive periapsis burn to any v-infinity (escDv
 *    380-880 m/s at aligned windows). Flown, 1.6 kN on
 *    the 37,987 kg owner preset delivers ~50-70 m/s in
 *    the +/-0.7 rad periapsis arc; escape v-infinity
 *    target is now capped at one arc of thrust.
 * 3. Gate velocity ignored. First heliocentric correction
 *    flies at the 3e8 m gate where |v-Mars| ~534 m/s
 *    along the asymptote (escape speed there), helping
 *    or hurting by alignment: anti-aligned 2027 priced
 *    corr 2,647, flown first correction 3,124 m/s.
 * 4. Chain omitted. Corrections after the first cost
 *    8-18% of it (finite burn, direction fixed ~11 h,
 *    Lambert re-targeting), plus ~30 m/s perigee trim
 *    and periapsis maintenance while waiting. Now priced:
 *    chain = 0.15*corr + 30 trim + min(40, 0.15/day wait),
 *    chain fraction scaling down with thrust accel.
 * 5. Preference over physics. Delay preference 3 m/s/day
 *    chose 2031 dep0 (priced honest 4,278 > 3,787 tank)
 *    over dep760 (2,46x) and missed Earth by 47 Gm; hot
 *    arrivals (vinfArr 5.5+ km/s skip out / shield ~6%
 *    at 5.0 km/s, 15 t entry sweep) were underweighted.
 *    Priced excess over available dv now weights 8x and
 *    vinfArr over 4.6 km/s weights +2/m/s. Coarse 20 d
 *    grid refined +-15 d at 5 d steps on physics cost
 *    only (dv + hotness + excess, not time preference).
 *    Warn-and-allow throughout: no window is refused.
 *
 * Owner preset exact: capsule 12,519 kg, kit 24,938 +
 * 2,562 onboard = 27,500 kg fuel, dry 10,487 kg, lunar
 * shield, flown 37,987 kg, available 3,787 m/s. Capture
 * orbit periapsis 400 km / apoapsis 200,000 km radius,
 * periapsis velocity along epoch Lambert asymptote
 * (same fixture as deep-local-90/91; full tanks in Mars
 * orbit remain hypothetical — outbound exceeds Heavy
 * lift). Priced (esc+corr+chain) vs flown used, m/s:
 *  2027-07-01 dep410 tof340 vinfArr3,628 priced 3,607
 *    (44+3,037+526) flown 3,691 (-2.3%), gamma -6.25,
 *    peak 5.7 g, splash survives, 336 kg fuel left.
 *    Before: dep400 priced 2,647, flown 3,787 tank-dry,
 *    gamma -27.7, peak 176 g, structural breakup.
 *  2031-01-01 dep760 tof225 vinfArr3,733 priced 2,558
 *    (51+2,120+388) flown 2,335 (+9.6%), gamma -6.25,
 *    peak 5.9 g, Earth reached; impact-destruction on
 *    heavy entry mass (6,672 kg fuel left, chute limit
 *    as 2032 in deep-local-91, pinned not hidden).
 *    Before: dep0 priced 3,390, flown 3,767, miss 47 Gm.
 *  2028-07-01 dep35 tof345 priced 3,095 flown 2,895
 *    (+6.9%), gamma -6.33, peak 5.6 g, survives.
 *  2028-01-01 dep220 tof345 priced 2,485 flown 2,643
 *    (-6.0%), peak 9.0 g, survives (probe, not flown here).
 *  2030-07-01 dep75 tof345 priced 2,914 flown 2,811
 *    (+3.7%), peak 5.7 g, survives (probe).
 *  2032-07-01 dep220 tof220 priced 2,672 flown 2,461
 *    (+8.6%), peak 5.2 g, heavy-entry impact (probe).
 *
 * Honest limits: priced total is a calibration, +-10%
 * across these epochs, not a guarantee — chain fraction
 * is Dragon-accel calibrated, periapsis altitude
 * oscillation during the wait is not in the pricing
 * context, capture-orbit orientation in a real arrival
 * will differ from this fixture, heavy-entry chute
 * limit and unmodelled life support/radiation/power
 * remain. Physics decides; nothing faked. */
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

  let t = 0, entry = null, splash = null, prev = null, priced = null;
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
    if (!priced && s.propulsion._retMarsPricedDvMps !== undefined)
      priced = { dv: s.propulsion._retMarsPricedDvMps,
        esc: s.propulsion._retMarsPricedEscDvMps,
        corr: s.propulsion._retMarsPricedCorrDvMps,
        chain: s.propulsion._retMarsPricedChainDvMps,
        vinfTarget: s.propulsion._retMarsVinfTargetMps,
        vinfDep: s.propulsion._retMarsVinfDepMps,
        vinfArr: s.propulsion._retMarsVinfArrMps,
        departDay: s.propulsion._retMarsDepartAt / 86400,
        arrivalDay: s.propulsion._retMarsArrivalAt / 86400 };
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
    fuelLeft: s.propulsion.fuelKg, rv, priced,
    departDay: s.propulsion._retMarsDepartAt / 86400,
    arrivalDay: s.propulsion._retMarsArrivalAt / 86400 };
}

const ownerPlan = () =>
  Vehicles.plan(24938, 12519, 'mars', 'lunar', 'crew-dragon');

function assertPricedHonest(r, label) {
  assert.ok(r.priced, label + ' priced plan latched');
  const p = r.priced;
  /* Parts sum to the priced total; chain/trim/maintenance
   * are inside it, not omitted. */
  assert.ok(Math.abs(p.esc + p.corr + p.chain - p.dv) < 1,
    `${label} parts ${Math.round(p.esc)}+${Math.round(p.corr)}` +
    `+${Math.round(p.chain)} = priced ${Math.round(p.dv)}`);
  assert.ok(p.chain > 300,
    `${label} chain/trim/maint priced ${Math.round(p.chain)} m/s`);
  /* Finite arc: escape burn and v-infinity target are
   * what one periapsis arc of Draco thrust delivers,
   * not the impulsive Oberth plan (esc 380-880 m/s,
   * target 1,300-1,900 m/s at aligned windows before). */
  assert.ok(p.esc < 100,
    `${label} escape burn priced ${Math.round(p.esc)} m/s`);
  assert.ok(p.vinfTarget < 450,
    `${label} escape v-inf target ${Math.round(p.vinfTarget)} m/s`);
  /* Priced vs flown within calibration band. */
  const err = p.dv / r.usedDv - 1;
  assert.ok(Math.abs(err) < 0.12,
    `${label} priced ${Math.round(p.dv)} vs flown ` +
    `${Math.round(r.usedDv)} m/s (${(err * 100).toFixed(1)}%)`);
}

test('pricing: 2027-07-01 press survives, priced honest', () => {
  /* Before deep-local-92: dep400, priced 2,647 m/s,
   * flown 3,787 tank-dry, gamma -27.7 deg, peak 176 g,
   * structural breakup. */
  const r = flyReturn('2027-07-01T00:00:00Z', ownerPlan(), 820);
  assertPricedHonest(r, '2027-07-01');
  assert.ok(r.priced.dv > 3400 && r.priced.dv < 3787,
    `priced ${Math.round(r.priced.dv)} m/s, inside the ` +
    '3,787 m/s tank but honestly marginal');
  assert.ok(r.entry, 'entry interface reached');
  assert.ok(Math.abs(r.entry.gammaDeg + 6.3) <= 0.25,
    `gamma ${r.entry.gammaDeg.toFixed(2)} deg`);
  assert.ok(r.rv.peakG < 10, `peak ${r.rv.peakG.toFixed(1)} g`);
  assert.equal(r.rv.failure, null, 'capsule survives');
  assert.ok(r.splash && r.splash.speed < 12,
    `splashdown ${r.splash && r.splash.speed.toFixed(1)} m/s`);
  assert.ok(r.fuelLeft > 0,
    `fuel left ${Math.round(r.fuelLeft)} kg (was tank-dry)`);
});

test('pricing: 2031-01-01 waits for affordable window', () => {
  /* Before: dep0 chosen by delay preference, priced
   * 3,390, flown 3,767, Earth miss 47 Gm. Affordable
   * window is ~760 d out; delay preference must not
   * outvote the tank. */
  const r = flyReturn('2031-01-01T00:00:00Z', ownerPlan(), 1060);
  assertPricedHonest(r, '2031-01-01');
  assert.ok(r.priced.departDay > 600,
    `departure day ${r.priced.departDay} (was dep0)`);
  assert.ok(r.priced.dv < 3000,
    `priced ${Math.round(r.priced.dv)} m/s affordable`);
  assert.ok(r.entry, 'Earth entry reached (was 47 Gm miss)');
  assert.ok(Math.abs(r.entry.gammaDeg + 6.3) <= 0.25,
    `gamma ${r.entry.gammaDeg.toFixed(2)} deg`);
  assert.ok(r.rv.peakG < 10, `peak ${r.rv.peakG.toFixed(1)} g`);
  /* Heavy-entry chute limit (deep-local-91/92: ~6.7 t
   * fuel left, impact) fixed in deep-local-93 by
   * pre-entry propellant venting to capsule + 1,500 kg
   * reserve — not by pricing: priced/flown dv above are
   * unchanged, vented kg are not burned dv. Golden
   * change with reason. */
  assert.ok(r.rv.ventedKg > 5000,
    `vented ${Math.round(r.rv.ventedKg)} kg excess propellant`);
  assert.ok(r.fuelLeft > 1000 && r.fuelLeft < 1600,
    `fuel left ${Math.round(r.fuelLeft)} kg (reserve kept)`);
  assert.equal(r.rv.failure, null,
    'survives after deep-local-93 propellant venting');
  assert.ok(r.splash && r.splash.speed < 12,
    `splashdown ${r.splash && r.splash.speed.toFixed(1)} m/s`);
});

test('pricing: 2028-07-01 proof epoch priced vs flown', () => {
  const r = flyReturn('2028-07-01T00:00:00Z', ownerPlan(), 450);
  assertPricedHonest(r, '2028-07-01');
  assert.equal(r.rv.failure, null, 'capsule survives');
  assert.ok(r.splash && r.splash.speed < 12,
    `splashdown ${r.splash && r.splash.speed.toFixed(1)} m/s`);
});

test('pricing: insufficient fuel priced honestly, not refused', () => {
  /* Warn-and-allow: real Dragon tank only (2,562 kg,
   * 643 m/s available). A window is still priced, its
   * honest total exceeds the tank, guidance arms and
   * physics decides (deep-local-90 flies the miss). */
  const real = Vehicles.plan(0, 12519, 'mars', 'lunar',
    'crew-dragon');
  const r = flyReturn('2028-07-01T00:00:00Z', real, 60);
  assert.ok(r.priced, 'window priced despite insufficient fuel');
  assert.ok(r.priced.dv > 2000,
    `priced ${Math.round(r.priced.dv)} m/s vs available ` +
    `${Math.round(real.dvMps)} m/s: shortfall stated, ` +
    'not hidden by an impulsive price');
});

test('pricing: source pins (asymptote sign, arc cap, weights)', () => {
  const src = readFileSync(
    new URL('../universe-guidance.js', import.meta.url), 'utf8');
  /* Periapsis velocity is h x e, not e x h. */
  assert.match(src, /_crossInto\(hM,eMVec,_guidTmp\)/);
  assert.doesNotMatch(src, /_crossInto\(eMVec,hM,_guidTmp\)/);
  /* Finite-arc cap and gate-velocity correction. */
  assert.match(src, /if\(escImp>arcDv\)continue;/);
  assert.match(src, /gateV2=2\*ctx\.muMars\/3e8/);
  /* Chain/trim/maintenance inside the price. */
  assert.match(src,
    /chain=chainFrac\(accel\)\*corr\+30\+maint/);
  /* Affordability and hot-arrival weights. */
  assert.match(src, /8\*Math\.max\(0,dvCost-availDv\)/);
  assert.match(src, /2\*Math\.max\(0,vinfArr-4600\)/);
  /* Priced plan latched and survives rebase keep-list. */
  assert.match(src, /_retMarsPricedDvMps=best\.dvCost/);
  /*154: priced latches live on the one propulsion object; retarget
   * keeps every _ret* key instead of deleting+rebasing. */
  assert.doesNotMatch(src, /rebaseReturnTimers/);
});
