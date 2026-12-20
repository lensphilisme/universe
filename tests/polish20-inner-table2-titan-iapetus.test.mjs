/* Polish20 — inner Standish Table 2a + Titan/Iapetus eccentric
 * fallback.
 * Measured before the fix:
 *  - Mercury-Mars had no Table 2a row, so the elements fallback
 *    extrapolated Table 1 past its 1800-2050 fit without limit.
 *    The inner planets degrade far more gently than the outer
 *    (thousands of km at year 1000) except Mars: 374k km from
 *    Astronomy Engine at year 3000 and 605k km at 1000 BC, vs
 *    Table 2a's 182k km at both. Table 2a (3000 BC-3000 AD, no
 *    Table 2b terms for the inner four) is the published recipe;
 *    Earth's row is the Earth-Moon barycentre in both tables.
 *  - Titan/Iapetus outside the Horizons cache rode the polish16
 *    mean-longitude circle at the catalogue distance: mean
 *    54k/max 71k km (Titan) and mean 158k/max 206k km (Iapetus)
 *    against the cached vectors, radius frozen, so the
 *    periapsis-apoapsis swing and equation-of-centre speed
 *    variation behind their libration were absent.
 * These tests execute the production functions extracted from
 * app.js against Astronomy Engine and the cached Horizons
 * vectors as oracles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const Astronomy = createRequire(import.meta.url)('../lib/astronomy.browser.min.js');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const J2000 = Date.UTC(2000, 0, 1, 12), AU_KM = 149597870.7;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function grab(name) {
  const i = app.indexOf('var ' + name + '=[');
  return eval(app.slice(i + 4 + name.length + 1, app.indexOf('];', i) + 1));
}
const PLANETS = (() => { let p = grab('PLANETS'); const i = app.indexOf('\nPLANETS=[');
  if (i >= 0) { let PLANETS = p; eval(app.slice(i + 1, app.indexOf('}]);', i) + 4)); p = PLANETS; }
  return p; })(); /* deep-local-82 PLANETS rest concat */
const INNER = ['mercury', 'venus', 'earth', 'mars'];
const elOf = id => PLANETS.find(x => x.id === id);

/* Standish Table 2a inner rows as published (JPL Approximate
 * Positions of the Planets), the oracle production is pinned
 * against. No Table 2b terms exist for these four. */
const T2 = {
  mercury: [0.38709843, 0.20563661, 7.00559432, 252.25166724, 77.45771895, 48.33961819, 0.00000000, 0.00002123, -0.00590158, 149472.67486623, 0.15940013, -0.12214182],
  venus: [0.72332102, 0.00676399, 3.39777545, 181.97970850, 131.76755713, 76.67261496, -0.00000026, -0.00005107, 0.00043494, 58517.81560260, 0.05679648, -0.27274174],
  earth: [1.00000018, 0.01673163, -0.00054346, 100.46691572, 102.93005885, -5.11260389, -0.00000003, -0.00003661, -0.01337178, 35999.37306329, 0.31795260, -0.24123856],
  mars: [1.52371243, 0.09336511, 1.85181869, -4.56813164, -23.91744784, 49.71320984, 0.00000097, 0.00009149, -0.00724757, 19140.29934243, 0.45223625, -0.26852431],
};
const T1 = id => [elOf(id).a, elOf(id).e, elOf(id).I, elOf(id).L,
  elOf(id).lp, elOf(id).om, ...elOf(id).rates];
/* Independent Standish propagation, scene axes AU (no 2b terms). */
function standish(row, T) {
  const a = row[0] + row[6] * T, e = row[1] + row[7] * T,
    I = row[2] + row[8] * T, L = row[3] + row[9] * T,
    lp = row[4] + row[10] * T, om = row[5] + row[11] * T;
  let M = (((L - lp) % 360) + 360) % 360 * D2R, E = M;
  for (let i = 0; i < 80; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (lp - om) * D2R, o = om * D2R, i = I * D2R;
  const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(o),
    so = Math.sin(o), ci = Math.cos(i), si = Math.sin(i);
  const x = (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp;
  const y = (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp;
  const z = (sw * si) * xp + (cw * si) * yp;
  return [x, z, -y];
}
function aeScene(name, dTT) {
  const v = Astronomy.HelioVector(name,
    Astronomy.AstroTime.FromTerrestrialTime(dTT));
  const ye = v.y * Math.cos(EPS) + v.z * Math.sin(EPS);
  const ze = -v.y * Math.sin(EPS) + v.z * Math.cos(EPS);
  return [v.x, ze, -ye];
}

class V3 {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  toArray() { return [this.x, this.y, this.z]; }
}
const segA = app.slice(app.indexOf('var SPIN_POLE={'),
  app.indexOf('/* Pole (RA/Dec deg'));
const segK = app.slice(app.indexOf('var ASTRO_BODY={'),
  app.indexOf('function fmtKm'));
const segB = app.slice(app.indexOf('var SURF_SPIN={'),
  app.indexOf('function surfAltAz'));
const segM = app.slice(app.indexOf('\nvar ECC_FALLBACK={') + 1 /* deep-local-82 skip stub */ /* polish21: data-driven table precedes moonOffsetKm */,
  app.indexOf('function addKm'));
const F = new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
  'Astronomy', 'THREE', 'window', 'UScale', 'dispDist', 'AU_KM',
  segA + segK + segB + segM +
  ';return {keplerAU,keplerPos,elementsAU,moonOffsetKm,ttMinusClockSec,surfBasis};')(
  D2R, Math.cos(EPS), Math.sin(EPS), J2000, () => null, undefined,
  { Vector3: V3 }, {},
  { AU_KM, circularOffset: (r, a, i) =>
    [r * Math.cos(a), r * Math.sin(a) * Math.sin(i),
     r * Math.sin(a) * Math.cos(i)] },
  a => a * 20, AU_KM);
/* Invert TT = clock + ttMinusClockSec(clock) by fixed point —
 * one step is not enough for Mercury at T=-50, where DeltaT is
 * hours and Mercury moves 4.1 deg/day. */
const dClockForT = T => {
  let d = T * 36525;
  for (let i = 0; i < 6; i++) d = T * 36525 - F.ttMinusClockSec(d) / 86400;
  return d;
};

test('inner Table 2a pinned, 12 entries; Table 1 inside, Table 2a outside', () => {
  for (const id of INNER) {
    assert.deepEqual(elOf(id).t2, T2[id], `${id} t2 row`);
    assert.equal(elOf(id).t2.length, 12, `${id} has no Table 2b terms`);
  }
  for (const T of [-1.99, -1, 0, 0.269, 0.49])
    for (const id of INNER)
      assert.ok(dist(F.elementsAU(elOf(id), dClockForT(T)).toArray(),
        standish(T1(id), T)) < 1e-9, `${id} T=${T} is Table 1`);
  for (const T of [-50, -10, -2.01, 0.51, 1, 5, 10])
    for (const id of INNER)
      assert.ok(dist(F.elementsAU(elOf(id), dClockForT(T)).toArray(),
        standish(T2[id], T)) < 1e-9, `${id} T=${T} is Table 2a`);
  /* Drawn = 20 x physics on the elements path at far epochs. */
  for (const T of [-30, 10])
    for (const id of INNER) {
      const d = dClockForT(T);
      assert.ok(dist(F.keplerPos(elOf(id), d).toArray(),
        F.keplerAU(elOf(id), d).toArray().map(v => v * 20)) < 1e-9,
        `${id} T=${T} drawn != 20x physics`);
    }
});

test('far epochs: Mars Table 2a far closer than Table 1 extrapolation; all bounded', () => {
  const names = { mercury: 'Mercury', venus: 'Venus',
    earth: 'Earth', mars: 'Mars' };
  /* Measured T2-AE: year 1000 5k-53k km, 3000 10k-182k,
   * 1000 BC 19k-182k. Mars T1-AE there: 34k / 374k / 605k km.
   * AE is itself a truncated VSOP87 (and Earth centre, not the
   * EM barycentre both Standish tables give), so it is an oracle
   * with generous bounds, not truth — Venus/Earth at deep-past
   * epochs sit closer to AE on Table 1 extrapolation, disclosed
   * in polish20.md; the published validity interval decides. */
  for (const yr of [1000, 3000, -1000]) {
    const T = (yr - 2000) / 100;
    for (const id of INNER) {
      const ae = aeScene(names[id], T * 36525);
      const t2err = dist(standish(T2[id], T), ae) * AU_KM;
      assert.ok(t2err < 2.5e5, `${id} ${yr} T2-AE ${Math.round(t2err)} km`);
      if (id === 'mars' && yr !== 1000) {
        const t1err = dist(standish(T1(id), T), ae) * AU_KM;
        assert.ok(t1err > 2 * t2err,
          `mars ${yr} T1 extrapolation ${Math.round(t1err)} vs T2 ${Math.round(t2err)} km`);
      }
    }
  }
  /* Boundary jumps are thousands of km, not the outer millions:
   * measured T=-2: 1.3k Mercury .. 17k Mars; T=0.5: 2.3k .. 46k. */
  const bound = { mercury: 5000, venus: 15000, earth: 18000, mars: 90000 };
  /* Jump measured table-vs-table at the same epoch (sampling
   * production either side would add Mercury's own motion:
   * 4.1 deg/day). Production switch side is pinned separately. */
  for (const Tb of [-2, 0.5])
    for (const id of INNER) {
      const jump = dist(standish(T1(id), Tb), standish(T2[id], Tb)) * AU_KM;
      assert.ok(jump > 500 && jump < bound[id],
        `${id} boundary T=${Tb} jump ${Math.round(jump)} km`);
      const eps = 1e-7;
      assert.ok(dist(F.elementsAU(elOf(id),
        dClockForT(Tb - Math.sign(Tb) * eps)).toArray(),
        standish(T1(id), Tb - Math.sign(Tb) * eps)) < 1e-9,
        `${id} just inside T=${Tb} is Table 1`);
      assert.ok(dist(F.elementsAU(elOf(id),
        dClockForT(Tb + Math.sign(Tb) * eps)).toArray(),
        standish(T2[id], Tb + Math.sign(Tb) * eps)) < 1e-9,
        `${id} just outside T=${Tb} is Table 2a`);
    }
});

/* Old polish16 circle, recomputed in-test for scale: catalogue
 * distance opposite the prime-meridian direction. */
function oldCircle(id, distKm, ms) {
  const X = F.surfBasis(id, ms).X;
  return [-distKm * X[0],
    -distKm * (-X[1] * Math.sin(EPS) + X[2] * Math.cos(EPS)),
    -distKm * (-X[1] * Math.cos(EPS) - X[2] * Math.sin(EPS))];
}
const MOONS = [
  { id: 'titan', n: 'Titan', dist: 1221870, per: 15.945,
    meanMax: 1500, maxMax: 2000, rMin: [1.18e6, 1.20e6],
    rMax: [1.25e6, 1.27e6] },
  { id: 'iapetus', n: 'Iapetus', dist: 3560820, per: 79.321,
    meanMax: 8000, maxMax: 12000, rMin: [3.44e6, 3.48e6],
    rMax: [3.65e6, 3.69e6] },
];
test('Titan/Iapetus fallback is the real eccentric orbit, not a circle', () => {
  for (const m of MOONS) {
    const rows = JSON.parse(fs.readFileSync(
      path.join(ROOT, `assets/data/ephemeris/${m.id}.json`), 'utf8')).rows;
    const mr = { mn: { n: m.n, dist: m.dist, per: m.per }, phase: 0.5 };
    let sum = 0, max = 0, n = 0, oldSum = 0;
    for (let i = 0; i < rows.length; i += 24) {
      const r = rows[i], ms = (r[0] - 2440587.5) * 86400000 - 69184;
      const truth = [r[1], r[3], -r[2]]; /* ecliptic -> scene */
      const err = dist(F.moonOffsetKm(mr, ms), truth); /* no cache */
      sum += err; max = Math.max(max, err); n++;
      oldSum += dist(oldCircle(m.id, m.dist, ms), truth);
    }
    assert.ok(sum / n < m.meanMax,
      `${m.id} fallback mean err ${Math.round(sum / n)} km`);
    assert.ok(max < m.maxMax,
      `${m.id} fallback max err ${Math.round(max)} km`);
    assert.ok(oldSum / n > 20 * (sum / n),
      `${m.id} old circle mean ${Math.round(oldSum / n)} vs new ${Math.round(sum / n)} km`);
    for (const r of [rows[0], rows[rows.length - 1]]) {
      const err = dist(
        F.moonOffsetKm(mr, (r[0] - 2440587.5) * 86400000 - 69184),
        [r[1], r[3], -r[2]]);
      assert.ok(err < m.maxMax, `${m.id} edge jump ${Math.round(err)} km`);
    }
    /* The swing and vis-viva speed ratio (1+e)/(1-e) ~ 1.06,
     * sampled over a full period in 2035. */
    let rMin = Infinity, rMax = 0, vMin = Infinity, vMax = 0;
    const t0 = Date.UTC(2035, 0, 1);
    for (let d = 0; d < m.per + 1; d += m.per / 720) {
      const ms = t0 + d * 86400000;
      const p = F.moonOffsetKm(mr, ms);
      const p2 = F.moonOffsetKm(mr, ms + 3600000);
      const r = Math.hypot(...p), v = dist(p, p2) / 3600;
      rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
      vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
    }
    assert.ok(rMin > m.rMin[0] && rMin < m.rMin[1],
      `${m.id} periapsis ${Math.round(rMin)} km`);
    assert.ok(rMax > m.rMax[0] && rMax < m.rMax[1],
      `${m.id} apoapsis ${Math.round(rMax)} km`);
    assert.ok(vMax / vMin > 1.04 && vMax / vMin < 1.08,
      `${m.id} speed ratio ${(vMax / vMin).toFixed(3)}`);
  }
});

test('libration survives the eccentric fallback (mean longitude = W rate)', () => {
  /* Sub-parent longitude relative to the prime meridian must rock
   * by the equation of centre (~+-3.3 deg), not stay pinned as it
   * did on the mean-longitude circle. Measured 2035: Titan
   * -3.33..+3.32 deg, Iapetus -3.14..+3.68 deg. */
  for (const m of MOONS) {
    const mr = { mn: { n: m.n, dist: m.dist, per: m.per }, phase: 0 };
    let lo = Infinity, hi = -Infinity;
    for (let d = 0; d < 200; d += 0.25) {
      const ms = Date.UTC(2035, 0, 1) + d * 86400000;
      const p = F.moonOffsetKm(mr, ms); /* scene (x, z_ecl, -y_ecl) */
      const ecl = [p[0], -p[2], p[1]];
      const eq = [ecl[0],
        Math.cos(EPS) * ecl[1] - Math.sin(EPS) * ecl[2],
        Math.sin(EPS) * ecl[1] + Math.cos(EPS) * ecl[2]];
      const b = F.surfBasis(m.id, ms);
      const u = eq.map(v => -v / Math.hypot(...eq));
      const lon = Math.atan2(
        u[0] * b.Y[0] + u[1] * b.Y[1] + u[2] * b.Y[2],
        u[0] * b.X[0] + u[1] * b.X[1] + u[2] * b.X[2]) / D2R;
      lo = Math.min(lo, lon); hi = Math.max(hi, lon);
    }
    assert.ok(lo < -2.8 && hi > 2.8 && hi - lo > 5.8 && hi - lo < 7.6,
      `${m.id} sub-parent rock ${lo.toFixed(2)}..${hi.toFixed(2)} deg`);
  }
});

test('wiring: 2b outer-only guard, W-rate mean motions, panels teach it', () => {
  assert.match(app, /if\(t2&&t2\.length>12\)Mdeg\+=/);
  assert.match(app, /titan:\[1221950\.7182,0\.02879602/); /* polish21: parent+moon GM row */
  assert.match(app, /iapetus:\[3563996\.5134,0\.02967516/);
  /* Mean motions are exactly the SURF_SPIN W rates, so spin and
   * orbit mean longitude cannot drift apart. */
  for (const id of ['titan', 'iapetus']) {
    const spin = app.match(new RegExp(id + ':\\{w0:[\\d.]+,rate:([\\d.]+)'));
    const ecc = app.match(new RegExp(
      id + ":\\[(?:[^,\\]]+,){6}([\\d.]+),")); /* polish22: rate is 7th field, precession rates/axis follow */
    assert.ok(spin && ecc && spin[1] === ecc[1],
      `${id} table rate ${ecc && ecc[1]} == W rate ${spin && spin[1]}`);
  }
  assert.match(app, /their real eccentric Kepler orbits outside it, periapsis–apoapsis swings included for every moon/ /* polish21: all moons, not three */);
  assert.match(app, /that swing is in the drawn orbit outside the cached Horizons window too/);
  /* Orbit line stays the single Table 1 ellipse. */
  assert.match(app, /t2 deliberately not copied/);
});
