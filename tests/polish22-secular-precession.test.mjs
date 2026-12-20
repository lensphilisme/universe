/* Polish22 — secular node/apsidal precession in the eccentric
 * Kepler fallback. Polish21's ellipse was fixed in inertial
 * space: Amalthea audited worse than the old circle (2,520 vs
 * 917 km mean; its plane precesses about Jupiter's pole with a
 * ~144 d period), Triton worse (171 vs 83; node period ~688 yr),
 * and Europa/Mimas max/edge errors grew (13.4k/11.7k km) from
 * resonant periapsis motion the fixed ellipse cannot follow.
 * Each ECC_FALLBACK row now also carries [node rate, apsidal
 * rate, precession axis]: the plane rotates about the axis
 * (parent spin axis blended with the solar-torque axis — the
 * Laplace pole; fitted Laplace axes for Phobos/Proteus,
 * Jupiter's pole for Callisto) and periapsis about the orbit
 * normal. Rates are fitted from the cached Horizons vectors
 * where the 180 d arc supports it (node-angle slope about the
 * axis; eccentricity-vector rotation slope, e^2-weighted so
 * near-zero-e instants cannot flip the angle — the naive angle
 * slope aliases to ~n for Tethys/Triton, whose osculating
 * periapsis is a forced term rotating at the orbital rate),
 * else J2+solar secular theory. Fit-vs-theory disagreements are
 * real physics, disclosed in polish22.md: Laplace-resonance
 * periapses of Io/Europa/Ganymede regress 0.73/0.75/0.13
 * deg/day where J2 theory predicts advance; Enceladus's
 * periapsis rate follows the Dione resonance (varpi-dot 0.336
 * vs resonance 2n_Dione - n_Enceladus = 0.338 deg/day);
 * Proteus sits near its Laplace plane (free inclination
 * ~0.05 deg) so J2 regression about Neptune's pole (-0.0727
 * deg/day, audit 83 km) fails against the cache while the
 * fitted Laplace-cone rate (-0.0870 about an axis 1.0 deg from
 * Neptune's pole) audits 20 km. Mean-longitude lock: with
 * s = sign(axis . orbit normal), M advances at
 * n - s*nodeRate - apsidalRate, so mean longitude about the
 * axis advances at exactly s*n = the signed W rate and the
 * mean face cannot drift from the spin. These tests recompute
 * every rate from the cache or theory, audit production
 * moonOffsetKm before (rates zeroed) vs after against held-out
 * cache rows, and check +-50 yr boundedness. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const eph = fs.readFileSync(path.join(ROOT, 'universe-ephemeris.js'), 'utf8');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const J2000 = Date.UTC(2000, 0, 1, 12);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => Math.hypot(...a), unit = a => a.map(x => x / norm(a));
const sub = (a, b) => a.map((x, i) => x - b[i]);
const scale = (a, s) => a.map(x => x * s);
const dist = (a, b) => norm(sub(a, b));
function rotAxis(p, axis, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return p.map((x, i) => x * c + cross(axis, p)[i] * s +
    axis[i] * dot(axis, p) * (1 - c));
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
const segM = app.slice(app.indexOf('\nvar ECC_FALLBACK={') + 1 /* deep-local-82 skip stub */,
  app.indexOf('function addKm'));
const F = new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
  'Astronomy', 'THREE', 'window', 'UScale', 'dispDist', 'AU_KM',
  segA + segK + segB + segM +
  ';return {moonOffsetKm,surfBasis,SURF_SPIN,SPIN_POLE,ECC_FALLBACK};')(
  D2R, Math.cos(EPS), Math.sin(EPS), J2000, () => null, undefined,
  { Vector3: V3 }, {},
  { AU_KM: 149597870.7, circularOffset: (r, a, i) =>
    [r * Math.cos(a), r * Math.sin(a) * Math.sin(i),
     r * Math.sin(a) * Math.cos(i)] },
  a => a * 20, 149597870.7);
/* deep-local-74: Moon shared, rest Observation MOONS.push(...) */
const moonsSeg = app.slice(app.indexOf('var MOONS=['),
  app.indexOf('});', app.indexOf('MOONS.push(')) + 3);
const MOONS = eval('(()=>{' + moonsSeg + ';return MOONS;})()');
const mnOf = id => MOONS.find(m => m.n.toLowerCase() === id);
const mrOf = id => { const mn = mnOf(id);
  return { mn: { n: mn.n, dist: mn.dist, per: mn.per }, phase: 0.5 }; };
const rowsOf = id => JSON.parse(fs.readFileSync(
  path.join(ROOT, `assets/data/ephemeris/${id}.json`), 'utf8')).rows;
const msAtJD = jd => (jd - 2440587.5) * 86400000 - 69184;
const muSeg = eph.slice(eph.indexOf('const MOON_MU={'),
  eph.indexOf(']};', eph.indexOf('const MOON_MU={')) + 2);
const MOON_MU = eval('(' + muSeg.slice('const MOON_MU='.length) + ')');
const IDS = Object.keys(F.ECC_FALLBACK);

/* Rate sources per moon: F = fitted from cache, T = J2+solar
 * theory, Z = zero (Charon: Pluto J2 unmeasured, solar node
 * rate ~8e-8 deg/day, audit already 1.8 km). */
const SRC = {
  phobos: 'FF', deimos: 'FF', io: 'FF', europa: 'FF',
  ganymede: 'FF', callisto: 'FF', amalthea: 'FF', mimas: 'FF',
  enceladus: 'FF', tethys: 'FT', dione: 'FF', rhea: 'FT',
  titan: 'TF', iapetus: 'TT', miranda: 'FF', ariel: 'FT',
  umbriel: 'FT', titania: 'FT', oberon: 'FT', proteus: 'FF',
  triton: 'FT', nereid: 'TT', charon: 'ZZ',
};
/* Parent J2, equatorial radius km, heliocentric mean motion
 * deg/day (standard values; Pluto J2 unmeasured, taken 0). */
const PARENT = {
  mars: { J2: 0.00196045, Req: 3396.2, np: 0.52402078 },
  jupiter: { J2: 0.0146966, Req: 71492, np: 0.08305618 },
  saturn: { J2: 0.01629071, Req: 60268, np: 0.03337191 },
  uranus: { J2: 0.00334343, Req: 25559, np: 0.01169817 },
  neptune: { J2: 0.003411, Req: 24764, np: 0.005981 },
  pluto: { J2: 0, Req: 1188.3, np: 0.003964 },
};
function series(id) {
  const mu = MOON_MU[id][0] + MOON_MU[id][1];
  return rowsOf(id).map(r => {
    const rv = r.slice(1, 4), v = r.slice(4, 7);
    const h = cross(rv, v), rn = norm(rv);
    const ev = cross(v, h).map((x, i) => x / mu - rv[i] / rn);
    return { dt: r[0] - 2461425.5, h: unit(h), ev, e: norm(ev) };
  });
}
function h0Of(row) {
  const I = row[2] * D2R, Om = row[3] * D2R;
  return [Math.sin(I) * Math.sin(Om), -Math.sin(I) * Math.cos(Om),
    Math.cos(I)];
}
function spinAxisEcl(parent) {
  const p = F.SPIN_POLE[parent], ra = p.a0 * D2R, dec = p.d0 * D2R;
  const eq = [Math.cos(dec) * Math.cos(ra),
    Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  const ecl = unit([eq[0],
    Math.cos(EPS) * eq[1] + Math.sin(EPS) * eq[2],
    -Math.sin(EPS) * eq[1] + Math.cos(EPS) * eq[2]]);
  /* Spin axis points along angular momentum: Uranus's IAU pole
   * is opposite its spin (negative W rate). */
  return F.SURF_SPIN[parent].rate < 0 ? scale(ecl, -1) : ecl;
}
function theoryRates(id) {
  const row = F.ECC_FALLBACK[id], parent = mnOf(id).p, P = PARENT[parent];
  const [a, e, I] = row, n = row[6], p = a * (1 - e * e);
  const pole = spinAxisEcl(parent);
  const iEq = Math.acos(Math.max(-1, Math.min(1,
    dot(h0Of(row), pole))));
  const kJ = 1.5 * P.J2 * (P.Req / p) ** 2 * n;
  const omJ2 = -kJ * Math.cos(iEq);
  const wJ2 = 0.5 * kJ * (5 * Math.cos(iEq) ** 2 - 1);
  const ks = P.np * P.np / n / Math.sqrt(1 - e * e);
  const omSun = -0.75 * ks * Math.cos(I * D2R);
  const wSun = 0.375 * ks * (5 * Math.cos(I * D2R) ** 2 - 1);
  /* Node-rate vector J2 (about spin axis) + solar (about
   * ecliptic pole); signed magnitude about the blend axis. */
  const V = pole.map((x, i) => omJ2 * x + omSun * [0, 0, 1][i]);
  const sgn = Math.sign(dot(V, pole)) || 1;
  return { om: sgn * norm(V), w: wJ2 + wSun, omJ2, omSun };
}
function phiSlope(id, axis) {
  const s = series(id);
  const u1 = Math.abs(axis[2]) < 0.9
    ? unit(cross([0, 0, 1], axis)) : unit(cross([1, 0, 0], axis));
  const u2 = cross(axis, u1), ts = [], ys = [];
  for (const x of s) {
    ts.push(x.dt);
    ys.push(Math.atan2(dot(x.h, u2), dot(x.h, u1)) / D2R);
  }
  const u = [ys[0]];
  for (let i = 1; i < ys.length; i++)
    u.push(u[i - 1] + ((ys[i] - ys[i - 1] + 540) % 360) - 180);
  const n = ts.length, mt = ts.reduce((q, x) => q + x, 0) / n,
    my = u.reduce((q, x) => q + x, 0) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (ts[i] - mt) * (u[i] - my); sxx += (ts[i] - mt) ** 2;
  }
  return sxy / sxx;
}
function omegaVectorFit(id, axis, omDot, wStart) {
  const s = series(id), row = F.ECC_FALLBACK[id];
  const h0 = h0Of(row), w = row[4] * D2R, Om = row[3] * D2R,
    I = row[2] * D2R;
  const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(Om),
    so = Math.sin(Om), ci = Math.cos(I), si = Math.sin(I);
  const u = [cw * co - sw * so * ci, cw * so + sw * co * ci, sw * si];
  const v = cross(h0, u);
  let wDot = wStart;
  for (let iter = 0; iter < 25; iter++) {
    let sw_ = 0, st = 0, sy = 0, stt = 0, sty = 0;
    for (const x of s) {
      const ev1 = rotAxis(x.ev, axis, -omDot * x.dt * D2R);
      const th = Math.atan2(dot(ev1, v), dot(ev1, u)) / D2R;
      const resid = ((th - wDot * x.dt + 540) % 360) - 180;
      const wt = x.e * x.e;
      sw_ += wt; st += wt * x.dt; sy += wt * resid;
      stt += wt * x.dt * x.dt; sty += wt * x.dt * resid;
    }
    const slope = (sw_ * sty - st * sy) / (sw_ * stt - st * st);
    wDot += slope;
    if (Math.abs(slope) < 1e-11) break;
  }
  return wDot;
}

test('row shape: rates + unit axis; lock sign; mean motion = |W|', () => {
  assert.equal(IDS.length, 23);
  for (const id of IDS) {
    const row = F.ECC_FALLBACK[id];
    assert.equal(row.length, 12, `${id} row length`);
    const axis = row.slice(9);
    assert.ok(Math.abs(norm(axis) - 1) < 2e-6, `${id} axis unit`);
    const s = Math.sign(dot(axis, h0Of(row)));
    /* Only Triton orbits retrograde about its precession axis. */
    assert.equal(s, id === 'triton' ? -1 : 1, `${id} lock sign`);
    if (id !== 'nereid')
      assert.equal(row[6], Math.abs(F.SURF_SPIN[id].rate),
        `${id} mean motion pinned to W rate`);
  }
  /* Bookkeeping wired in production: M rate compensated so
   * mean longitude about the axis advances at exactly s*n. */
  assert.match(app, /ef\[6\]-nsgn\*ef\[7\]-ef\[8\]/);
  assert.match(app, /nrot\(np,nh,ef\[8\]\*ndt\*D2R\)/);
  assert.match(app, /nrot\(np,\[ef\[9\],ef\[10\],ef\[11\]\],ef\[7\]\*ndt\*D2R\)/);
});

test('rates reproduce cache fits / J2+solar theory per source', () => {
  for (const id of IDS) {
    const row = F.ECC_FALLBACK[id], axis = row.slice(9);
    const th = theoryRates(id), src = SRC[id];
    if (src[0] === 'F') {
      const fit = phiSlope(id, axis);
      /* Phobos/Proteus rates come from cone fits of the orbit
       * normal (Laplace axis + rate jointly); the node-angle
       * slope about the fitted axis agrees to ~1%. */
      const tol = (id === 'phobos' || id === 'proteus')
        ? 0.02 * Math.abs(row[7]) : 0.01 * Math.abs(row[7]) + 1e-7;
      assert.ok(Math.abs(fit - row[7]) < tol,
        `${id} node rate ${row[7]} vs cache slope ${fit}`);
    } else if (src[0] === 'T') {
      assert.ok(Math.abs(th.om - row[7]) < 0.01 * Math.abs(th.om) + 1e-9,
        `${id} node rate ${row[7]} vs theory ${th.om}`);
    } else assert.equal(row[7], 0, `${id} node rate zero`);
    if (src[1] === 'F') {
      const fit = omegaVectorFit(id, axis, row[7], th.w);
      assert.ok(Math.abs(fit - row[8]) < 0.01 * Math.abs(row[8]) + 1e-7,
        `${id} apsidal rate ${row[8]} vs cache fit ${fit}`);
    } else if (src[1] === 'T') {
      assert.ok(Math.abs(th.w - row[8]) < 0.01 * Math.abs(th.w) + 1e-9,
        `${id} apsidal rate ${row[8]} vs theory ${th.w}`);
    } else assert.equal(row[8], 0, `${id} apsidal rate zero`);
  }
  /* Headline disagreements are the disclosed physics, pinned
   * so a silent rate change cannot hide them: Laplace
   * periapses regress where J2 theory advances them. */
  for (const id of ['io', 'europa', 'ganymede']) {
    assert.ok(F.ECC_FALLBACK[id][8] < 0 &&
      theoryRates(id).w > 0, `${id} resonant periapsis regression`);
  }
  const enc = F.ECC_FALLBACK.enceladus;
  const varpiDot = enc[7] + enc[8];
  const resonance = 2 * F.SURF_SPIN.dione.rate -
    F.SURF_SPIN.enceladus.rate;
  assert.ok(Math.abs(varpiDot - resonance) < 0.01,
    `enceladus varpi-dot ${varpiDot} ~ resonance ${resonance}`);
  /* Triton node period from the fitted rate ~688 yr, the
   * published pole-precession period (polish14). */
  const tritonPeriodYr = 360 / F.ECC_FALLBACK.triton[7] / 365.25;
  assert.ok(Math.abs(tritonPeriodYr - 688) < 5,
    `triton node period ${tritonPeriodYr.toFixed(0)} yr`);
  /* Amalthea plane turns in ~144 d. */
  const amaltheaPeriodD = 360 / Math.abs(F.ECC_FALLBACK.amalthea[7]);
  assert.ok(amaltheaPeriodD > 140 && amaltheaPeriodD < 148,
    `amalthea node period ${amaltheaPeriodD.toFixed(1)} d`);
});

/* Measured audit (mean km, polish21 fixed ellipse -> polish22
 * precessing), held-out rows every 24th from index 12. */
const AUDIT = {
  phobos: [83.9, 7.6], deimos: [9.9, 7.9], io: [1677.7, 483.2],
  europa: [5375.7, 658.7], ganymede: [877.2, 704.6],
  callisto: [263.3, 262.6], amalthea: [2519.9, 81.5],
  mimas: [4941.0, 899.5], enceladus: [758.4, 664.5],
  tethys: [855.3, 553.0], dione: [436.1, 430.7],
  rhea: [350.2, 344.0], titan: [170.7, 154.2],
  iapetus: [5546.9, 5541.0], miranda: [395.5, 240.0],
  ariel: [57.8, 57.8], umbriel: [279.5, 279.5],
  titania: [775.9, 774.3], oberon: [1324.9, 1324.4],
  proteus: [20.9, 20.4], triton: [170.7, 114.7],
  nereid: [4181.6, 4102.6], charon: [1.8, 1.8],
};
function auditMean(id) {
  const rows = rowsOf(id), mr = mrOf(id);
  let sum = 0, max = 0, n = 0;
  for (let i = 12; i < rows.length; i += 24) {
    const r = rows[i];
    const err = dist(F.moonOffsetKm(mr, msAtJD(r[0])),
      [r[1], r[3], -r[2]]);
    sum += err; max = Math.max(max, err); n++;
  }
  let edge = 0;
  for (const r of [rows[0], rows[rows.length - 1]])
    edge = Math.max(edge, dist(F.moonOffsetKm(mr, msAtJD(r[0])),
      [r[1], r[3], -r[2]]));
  return { mean: sum / n, max, edge };
}

test('audit vs held-out cache: fixed ellipse -> precessing', () => {
  for (const id of IDS) {
    const after = auditMean(id);
    const row = F.ECC_FALLBACK[id];
    const saved = [row[7], row[8]];
    row[7] = 0; row[8] = 0; /* polish21 fixed ellipse, production fn */
    const before = auditMean(id);
    row[7] = saved[0]; row[8] = saved[1];
    const [bMean, aMean] = AUDIT[id];
    assert.ok(Math.abs(before.mean - bMean) < 0.05 * bMean + 1,
      `${id} before mean ${before.mean.toFixed(1)} ~ ${bMean}`);
    assert.ok(Math.abs(after.mean - aMean) < 0.05 * aMean + 1,
      `${id} after mean ${after.mean.toFixed(1)} ~ ${aMean}`);
    /* Precession never makes the in-window mean worse; Ariel/
     * Umbriel/Charon are periodic-floor moons (~unchanged). */
    assert.ok(after.mean <= before.mean * 1.01 + 0.1,
      `${id} ${before.mean.toFixed(1)} -> ${after.mean.toFixed(1)} km`);
  }
  /* Amalthea now beats the old circle (917 km mean) by >10x;
   * Triton improves but stays above its circle (83 km) —
   * disclosed osculating-element bias, polish22.md. */
  assert.ok(auditMean('amalthea').mean < 917 / 5, 'amalthea << circle');
  const triton = auditMean('triton');
  assert.ok(triton.mean > 83 && triton.mean < 171,
    `triton ${triton.mean.toFixed(1)} km between circle and fixed`);
  assert.ok(triton.edge < 160, `triton edge ${triton.edge.toFixed(0)} km`);
  /* Europa/Mimas edge jumps collapse from 13.4k/11.7k km. */
  assert.ok(auditMean('europa').edge < 2000, 'europa edge');
  assert.ok(auditMean('mimas').edge < 2000, 'mimas edge');
});

test('extrapolation +-10/+-50 yr: bounded on ellipse, lock holds', () => {
  for (const id of IDS) {
    const row = F.ECC_FALLBACK[id], mr = mrOf(id);
    const per = Math.abs(360 / row[6]);
    for (const yr of [-50, -10, 10, 50]) {
      for (let k = 0; k < 360; k++) {
        const ms = Date.UTC(2027 + yr, 0, 1) +
          k * per / 360 * 86400000;
        const p = F.moonOffsetKm(mr, ms), r = norm(p);
        assert.ok(p.every(Number.isFinite), `${id} finite ${yr}yr`);
        assert.ok(r >= row[0] * (1 - row[1]) * 0.999 &&
          r <= row[0] * (1 + row[1]) * 1.001,
          `${id} r ${Math.round(r)} in swing at ${yr}yr`);
      }
    }
  }
  /* Spin/orbit lock decades out: clean moons' sub-parent
   * longitude rock stays centred (mean longitude advances at
   * the W rate by construction); Triton's rock recentred from
   * +0.32..+0.37 deg (polish21, 2035) to ~0 once its plane
   * precesses with its spin pole. */
  const rock = (id, year) => {
    const mn = mnOf(id), mr = mrOf(id), per = Math.abs(mn.per);
    const span = Math.min(400, Math.max(2 * per, 30));
    let lo = Infinity, hi = -Infinity;
    for (let d = 0; d < span; d += per / 720) {
      const ms = Date.UTC(year, 0, 1) + d * 86400000;
      const p = F.moonOffsetKm(mr, ms);
      const ecl = [p[0], -p[2], p[1]];
      const eq = [ecl[0],
        Math.cos(EPS) * ecl[1] - Math.sin(EPS) * ecl[2],
        Math.sin(EPS) * ecl[1] + Math.cos(EPS) * ecl[2]];
      const bs = F.surfBasis(id, ms);
      const u = eq.map(x => -x / norm(eq));
      const lon = Math.atan2(dot(u, bs.Y), dot(u, bs.X)) / D2R;
      lo = Math.min(lo, lon); hi = Math.max(hi, lon);
    }
    return [lo, hi];
  };
  for (const id of ['io', 'europa', 'titan', 'triton', 'amalthea']) {
    const [lo, hi] = rock(id, 2075);
    assert.ok(Math.abs(lo + hi) / 2 < 0.1,
      `${id} 2075 rock centred ${lo.toFixed(2)}..${hi.toFixed(2)}`);
  }
});

test('wiring: panel teaches precession', () => {
  assert.match(app,
    /each orbit plane and periapsis precessing at its measured secular rate/);
  assert.match(app, /Amalthea’s plane turns full circle in ~144 days/);
  assert.match(app, /Triton’s in ~688 years/);
});
