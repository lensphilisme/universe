import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const Astronomy = createRequire(import.meta.url)(
  '../lib/astronomy.browser.min.js');

/* Mars transfer (owner order 2026-12-13: "Try go to mars" —
 * headless). As shipped, finite-propulsion guidance was
 * destination-blind (Mars selected flew Moon guidance) and
 * live gravity points carried no body velocity far from
 * Earth; the as-shipped attempt at the panel-minimum
 * 18,942 kg declaration impacted Earth on day 7.9 with Mars
 * never closer than 149M km. Guidance now flies a Lambert
 * departure window, perigee-burn escape campaign, cruise
 * corrections and elliptical capture. The energy wall is
 * the honest result: ideal total for the closing Dec 2026
 * window exceeds what Falcon Heavy can lift even expendable,
 * and flown low-thrust losses add ~700-1,500 m/s over ideal.
 * Capture is proven from transfer state; a full
 * departure-to-capture flight at a liftable declaration is
 * NOT proven and the panel says so. */

const AU = 149597870700, EPS = 23.439281 * Math.PI / 180;
const CEPS = Math.cos(EPS), SEPS = Math.sin(EPS);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2],
  a[0]*b[1]-a[1]*b[0]];
function conv(v) {
  const ye = v.y*CEPS + v.z*SEPS, ze = -v.y*SEPS + v.z*CEPS;
  return [v.x*AU, ze*AU, -ye*AU];
}
function bodyPos(id, ms) {
  if (id === 'sun') return [0, 0, 0];
  const name = { mercury:'Mercury', venus:'Venus', earth:'Earth',
    mars:'Mars', jupiter:'Jupiter', saturn:'Saturn', uranus:'Uranus',
    neptune:'Neptune' }[id];
  if (name) return conv(Astronomy.HelioVector(name, new Date(ms)));
  const e = bodyPos('earth', ms);
  const gv = Astronomy.GeoVector('Moon', new Date(ms), false);
  const y = gv.y*CEPS + gv.z*SEPS, z = -gv.y*SEPS + gv.z*CEPS;
  return [e[0]+gv.x*AU, e[1]+z*AU, e[2]-y*AU];
}
const bodyVel = (id, ms) =>
  P.sub(bodyPos(id, ms + 500), bodyPos(id, ms - 500));
const IDS = ['sun','mercury','venus','earth','moon','mars',
  'jupiter','saturn','uranus','neptune'];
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
    if (id === 'sun') return { p: [0,0,0], v: [0,0,0] };
    const rows = this.tables[id];
    const x = Math.max(0, Math.min(rows.length - 1.001, t / this.step));
    const i = Math.floor(x), f = x - i, h = this.step;
    const a = rows[i], b = rows[i + 1];
    const h00 = 2*f**3-3*f**2+1, h10 = f**3-2*f**2+f;
    const h01 = -2*f**3+3*f**2, h11 = f**3-f**2;
    const dh00 = 6*f**2-6*f, dh10 = 3*f**2-4*f+1;
    const dh01 = -6*f**2+6*f, dh11 = 3*f**2-2*f;
    return {
      p: [0,1,2].map(k => h00*a.p[k]+h10*h*a.v[k]+h01*b.p[k]+h11*h*b.v[k]),
      v: [0,1,2].map(k => (dh00*a.p[k]+dh01*b.p[k])/h + dh10*a.v[k] + dh11*b.v[k]),
    };
  }
  points(t) {
    return IDS.map(id => {
      const { p, v } = this.state(id, t), b = P.bodies[id];
      return { id, p, v, mu: b[1], radius: b[0] };
    });
  }
}
function flyMars(epochMs, fuelKg, maxDays, opts = {}) {
  const eph = new Ephemeris(epochMs, maxDays + 2);
  const earth = eph.state('earth', 0), r = 6571000;
  const vc = Math.sqrt(P.bodies.earth[1] / r);
  const incl = (opts.inclDeg ?? 28.6) * Math.PI / 180;
  const radial = P.unit(earth.p), pole = [0, 1, 0];
  const normal = P.unit(P.add(P.mul(pole, Math.cos(incl)),
    P.mul(P.unit(cross(pole, radial)), Math.sin(incl))));
  const u = P.unit(cross(normal, radial)), w = cross(normal, u);
  const s = P.start(P.add(earth.p, P.mul(u, r)),
    P.add(earth.v, P.mul(w, vc)));
  s.propulsion = { dryKg: 9500, fuelKg, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0 };
  let t = 0, minMarsAlt = Infinity;
  const phases = new Set();
  while (t < maxDays * 86400) {
    const pts = eph.points(t), mars = eph.state('mars', t);
    const desired = P.bodies.mars[0] + 400000;
    const dir = P.unit(P.sub(s.p, mars.p));
    const target = { p: P.add(mars.p, P.mul(dir, desired)),
      v: P.add(mars.v, P.orbitVelocity(P.bodies.mars[1],
        P.mul(dir, desired), P.sub(s.v, mars.v))) };
    const near = Math.min(...pts.map(b =>
      Math.max(0, P.norm(P.sub(b.p, s.p)) - b.radius)));
    const dt = near < 2e7 ? 5 : near < 1e8 ? 20 : 60;
    P.step(s, dt, target, pts, P.G0, 30000);
    t += dt;
    minMarsAlt = Math.min(minMarsAlt,
      P.norm(P.sub(s.p, mars.p)) - P.bodies.mars[0]);
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (opts.stopPhase && s.propulsion.guidancePhase === opts.stopPhase)
      break;
  }
  return { s, t, phases, minMarsAlt };
}

test('Lambert transfer validates against numeric propagation', () => {
  const epoch = Date.parse('2026-12-13T22:39:00Z');
  const rE = bodyPos('earth', epoch), vE = bodyVel('earth', epoch);
  const rM = bodyPos('mars', epoch + 260 * 86400000);
  const sol = P.lambertTransfer(rE, rM, 260 * 86400, P.bodies.sun[1]);
  assert.ok(sol);
  let p = rE.slice(), v = sol.v1.slice();
  const dt = 3600, muS = P.bodies.sun[1];
  for (let t = 0; t < 260 * 86400; t += dt) {
    const acc = pp => P.mul(pp, -muS / P.norm(pp) ** 3);
    const a1 = acc(p);
    p = P.add(p, P.add(P.mul(v, dt), P.mul(a1, .5 * dt * dt)));
    v = P.add(v, P.mul(P.add(a1, acc(p)), .5 * dt));
  }
  assert.ok(P.norm(P.sub(p, rM)) < 2e6,
    `miss ${Math.round(P.norm(P.sub(p, rM)) / 1000)} km`);
  const vinfDep = P.norm(P.sub(sol.v1, vE));
  assert.ok(vinfDep > 5000 && vinfDep < 5500,
    `Dec 2026 departure v-infinity ${Math.round(vinfDep)} m/s`);
});

test('window pricing: Dec 2026 total exceeds expendable lift, 2035 fits ideal', () => {
  const price = (epochMs) => {
    const eph = new Ephemeris(epochMs, 2);
    const earth = eph.state('earth', 0), mars = eph.state('mars', 0);
    const dummy = P.start(earth.p, earth.v);
    dummy.propulsion = { dryKg: 9500, fuelKg: 45500, ispS: 300,
      thrustN: 1600, usedDeltaVMps: 0 };
    return P.planMarsTransfer(dummy,
      { id: 'earth', ...earth }, { id: 'mars', ...mars });
  };
  const dec26 = price(Date.parse('2026-12-13T22:39:00Z'));
  assert.ok(dec26.totalDvMps > 5300,
    `Dec 2026 ideal total ${Math.round(dec26.totalDvMps)} m/s`);
  // Ideal declaration for that total, dry floor 9,500 kg, Isp 300 s.
  const idealFuel = 9500 * (Math.exp(dec26.totalDvMps / (300 * P.G0)) - 1);
  assert.ok(idealFuel > 48000,
    `ideal declaration ${Math.round(idealFuel)} kg`);
  assert.ok(9500 + idealFuel > 57000, 'flown mass beyond Heavy lift');
  const jun35 = price(Date.parse('2035-04-20T00:00:00Z'));
  assert.ok(jun35.totalDvMps < 4500,
    `2035 ideal total ${Math.round(jun35.totalDvMps)} m/s`);
});

test('Heavy lift wall: expendable maximum and recovery maximum', () => {
  const expendable = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 50000, stage1ReserveKg: 0 /* US76+LC-39A expendable wall ~50 t */ });
  assert.ok(expendable.orbit.periapsisAltitude > 140000);
  assert.deepEqual(expendable.cores.map(c => c.phase),
    ['crashed', 'crashed', 'crashed']);
  const tooHeavy = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 58600, stage1ReserveKg: 0 });
  assert.ok(tooHeavy.orbit.periapsisAltitude < 140000,
    'ideal Dec 2026 Mars mass does not reach stable orbit');
  const recovery = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 37500, stage1ReserveKg: 30000 });
  assert.ok(recovery.orbit.periapsisAltitude > 150000);
  assert.deepEqual(recovery.cores.map(c => c.phase),
    ['landed', 'landed', 'landed']);
});

test('Mars destination flies Mars guidance, not Moon guidance', () => {
  const r = flyMars(Date.parse('2026-12-13T22:39:00Z'), 45500, 3);
  assert.ok([...r.phases].some(p => p.startsWith('mars-')),
    [...r.phases].join(','));
  assert.ok(!r.phases.has('departure') && !r.phases.has('phasing') &&
    !r.phases.has('transfer') && !r.phases.has('arrival'),
    'no lunar phases for a Mars destination');
  assert.ok(r.s.propulsion._marsPlan.totalDvMps > 5300);
});

test('Dec 2026 attempt at maximum liftable declaration runs dry, no capture', () => {
  const r = flyMars(Date.parse('2026-12-13T22:39:00Z'), 45500, 220);
  assert.equal(r.s.propulsion.fuelKg, 0,
    'fuel exhausted in the departure campaign');
  assert.ok(!r.phases.has('mars-orbit'));
  assert.ok(r.minMarsAlt > 5e10,
    `Mars miss ${Math.round(r.minMarsAlt / 1e6)}M km`);
});

test('cruise corrections and elliptical capture from transfer state, stable drift', () => {
  const epoch = Date.parse('2035-06-29T00:00:00Z');
  const eph = new Ephemeris(epoch, 340);
  const earth = eph.state('earth', 0), mars = eph.state('mars', 0);
  const muS = P.bodies.sun[1];
  let best = null;
  for (let tofD = 160; tofD <= 280; tofD += 5) {
    const arr = P.keplerPropagate(mars.p, mars.v, muS, tofD * 86400);
    const sol = P.lambertTransfer(earth.p, arr.p, tofD * 86400, muS);
    if (!sol) continue;
    const vinfD = P.sub(sol.v1, earth.v), vinfA = P.sub(sol.v2, arr.v);
    const total = P.marsTransferPrice(P.norm(vinfD), P.norm(vinfA));
    if (!best || total < best.total) best = { tofD, vinfD, vinfA, total };
  }
  assert.ok(best.total < 4500);
  const startP = P.add(earth.p, P.mul(P.unit(best.vinfD), 2e9));
  const arrAim = P.keplerPropagate(mars.p, mars.v, muS, best.tofD * 86400);
  const sol0 = P.lambertTransfer(startP, arrAim.p, best.tofD * 86400, muS);
  const s = P.start(startP, sol0.v1);
  s.propulsion = { dryKg: 9500, fuelKg: 12000, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0, guidancePhase: 'mars-cruise',
    _marsPlan: { escapeAt: 0, arrivalAt: best.tofD * 86400,
      tofDays: best.tofD, vinfDepVec: best.vinfD, vinfArrVec: best.vinfA,
      vinfDepMps: P.norm(best.vinfD), vinfArrMps: P.norm(best.vinfA),
      totalDvMps: best.total, leadDays: 0 } };
  let t = 0, minMarsAlt = Infinity;
  while (t < 340 * 86400) {
    const pts = eph.points(t), m = eph.state('mars', t);
    const desired = P.bodies.mars[0] + 400000;
    const dir = P.unit(P.sub(s.p, m.p));
    const target = { p: P.add(m.p, P.mul(dir, desired)),
      v: P.add(m.v, P.orbitVelocity(P.bodies.mars[1],
        P.mul(dir, desired), P.sub(s.v, m.v))) };
    const near = Math.min(...pts.map(b =>
      Math.max(0, P.norm(P.sub(b.p, s.p)) - b.radius)));
    const dt = near < 2e7 ? 5 : near < 1e8 ? 20 : 60;
    P.step(s, dt, target, pts, P.G0, 30000);
    t += dt;
    minMarsAlt = Math.min(minMarsAlt,
      P.norm(P.sub(s.p, m.p)) - P.bodies.mars[0]);
    if (s.propulsion.guidancePhase === 'mars-orbit' &&
        t > s.propulsion._marsCapture.at + 90 * 86400) break;
  }
  assert.equal(s.propulsion.guidancePhase, 'mars-orbit');
  const cap = s.propulsion._marsCapture;
  assert.ok(cap.apoRadiusM < 2.2e8, `apoapsis ${Math.round(cap.apoRadiusM/1000)} km`);
  assert.ok(cap.periRadiusM > P.bodies.mars[0] + 250000);
  assert.ok(minMarsAlt > 0, 'no Mars impact');
  const m = eph.state('mars', t);
  const rM = P.sub(s.p, m.p), vM = P.sub(s.v, m.v);
  const epsM = P.norm(vM) ** 2 / 2 - P.bodies.mars[1] / P.norm(rM);
  assert.ok(epsM < 0, 'still bound after 90-day drift');
});

test('panel prices Mars total mission and states the wall', () => {
  // Total-mission copy lives in the walkthrough teaching cards
  // (deep-local-54), not app.js panel strings.
  const wt = readFileSync(new URL('../universe-walkthrough.js', import.meta.url), 'utf8');
  /* root298: static 5,350 was stale (2026-12-29 ideal 9,450,
   * next window 2028-11-24 ideal 4,529); copy is date-priced
   * capture-only with return dv explicitly excluded. */
  assert.match(wt, /Mars ORBIT \(not just departure\) is date-priced capture-only/);
  assert.match(wt, /return Δv is NOT in this price/);
  assert.doesNotMatch(wt, /needs ~5,350/);
  assert.match(wt, /beyond Falcon Heavy lift in this model even expendable/);
  assert.match(wt, /missed Mars by ~103M km/);
  assert.match(wt, /life support, radiation and power for a ~7-month cruise are not modelled/);
});
