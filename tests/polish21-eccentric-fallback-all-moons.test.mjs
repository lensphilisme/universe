/* Polish21 — eccentric Kepler fallback for every sync moon.
 * Before: only Nereid (polish19) and Titan/Iapetus (polish20)
 * left the polish16 mean-longitude circle outside the cached
 * Horizons window; the other 20 synchronous moons rode a circle
 * at the catalogue distance, deleting their periapsis-apoapsis
 * swing and libration rock (largest: Callisto e ~ 0.007, old
 * circle mean 20,897 km from the cached vectors; Europa 9,513;
 * Mimas 5,648; Io 2,704; Enceladus 1,718; Umbriel 1,755).
 * Every sync moon has cached Horizons vectors in-repo
 * (assets/data/ephemeris/, 180 d hourly), so all 22 now carry
 * osculating elements from the cache midpoint state in one
 * data-driven ECC_FALLBACK table, mean motion = |WGCCRE W rate|
 * (M advances around the orbit's own angular momentum, so
 * negative-W moons' ecliptic longitude still decreases at the
 * signed W rate). Titan/Iapetus rows were recomputed with
 * parent+moon GM like the rest (Titan audit mean 0.7k -> 0.17k
 * km). Polish22 adds secular node/apsidal precession to the
 * same rows (see polish22 test): Amalthea's disclosed
 * regression is fixed (2,520 -> 82 km mean, under the circle's
 * 917); Triton remains the one disclosed exception still worse
 * than the circle in-window (171 -> 115 km vs circle 83;
 * osculating-element bias, polish22.md). Audit/rock pins below
 * are the polish22 measured values.
 * These tests execute production moonOffsetKm/surfBasis
 * extracted from app.js against cached Horizons rows the
 * fallback never sees in production (sampling offset excludes
 * the midpoint anchor row). */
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
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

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
const segM = app.slice(app.indexOf('\nvar ECC_FALLBACK={') + 1, /* deep-local-82: skip stub string in @world marker */
  app.indexOf('function addKm'));
const F = new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
  'Astronomy', 'THREE', 'window', 'UScale', 'dispDist', 'AU_KM',
  segA + segK + segB + segM +
  ';return {moonOffsetKm,surfBasis,SURF_SPIN,ECC_FALLBACK};')(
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

/* Measured audit (mean/max km vs every 24th cache row from
 * index 12, edge = worse cache-edge jump, rock = sub-parent
 * longitude range sampled over 2035). Bounds carry ~1.6x
 * headroom; oldMean is the polish16 circle's measured mean. */
const AUDIT = {
  phobos: { meanMax: 13, maxMax: 22, edgeMax: 5, oldMean: 119, rock: [-1.20, -0.07] },
  deimos: { meanMax: 13, maxMax: 34, edgeMax: 24, oldMean: 12, rock: [0.13, 0.22] },
  io: { meanMax: 774, maxMax: 1112, edgeMax: 319, oldMean: 2704, rock: [-0.53, 0.53] },
  europa: { meanMax: 1054, maxMax: 2674, edgeMax: 2637, oldMean: 9513, rock: [-1.01, 1.04] },
  ganymede: { meanMax: 1128, maxMax: 3274, edgeMax: 2617, oldMean: 4031, rock: [-0.30, 0.33] },
  callisto: { meanMax: 421, maxMax: 863, edgeMax: 559, oldMean: 20897, rock: [-0.84, 0.83] },
  amalthea: { meanMax: 131, maxMax: 270, edgeMax: 280, oldMean: 917, rock: [-0.73, 0.73] },
  mimas: { meanMax: 1440, maxMax: 2599, edgeMax: 2380, oldMean: 5648, rock: [-14.60, -10.36] },
  enceladus: { meanMax: 1064, maxMax: 1534, edgeMax: 1457, oldMean: 1718, rock: [-0.45, 0.45] },
  tethys: { meanMax: 885, maxMax: 1267, edgeMax: 1145, oldMean: 2614, rock: [0.48, 0.76] },
  dione: { meanMax: 690, maxMax: 970, edgeMax: 618, oldMean: 1292, rock: [-0.23, 0.24] },
  rhea: { meanMax: 551, maxMax: 926, edgeMax: 585, oldMean: 894, rock: [-0.11, 0.10] },
  titan: { meanMax: 247, maxMax: 351, edgeMax: 323, oldMean: 54172, rock: [-3.30, 3.30] },
  iapetus: { meanMax: 8866, maxMax: 15538, edgeMax: 9487, oldMean: 158209, rock: [-3.12, 3.70] },
  miranda: { meanMax: 385, maxMax: 895, edgeMax: 837, oldMean: 570, rock: [-1.60, -1.22] }, /* polish34: catalogue dist 129,390->129,900 km (Kepler-consistent) improves the circle baseline 735->570 */
  ariel: { meanMax: 93, maxMax: 247, edgeMax: 105, oldMean: 555, rock: [-0.01, 0.09] },
  umbriel: { meanMax: 448, maxMax: 1093, edgeMax: 336, oldMean: 1755, rock: [-0.48, 0.32] },
  titania: { meanMax: 1239, maxMax: 2528, edgeMax: 2046, oldMean: 1919, rock: [-0.12, 0.08] },
  oberon: { meanMax: 2120, maxMax: 4106, edgeMax: 2489, oldMean: 2325, rock: [-0.23, 0.27] },
  proteus: { meanMax: 33, maxMax: 72, edgeMax: 62, oldMean: 228, rock: [-0.06, 0.05] },
  triton: { meanMax: 184, maxMax: 245, edgeMax: 240, oldMean: 83, rock: [-0.02, 0.02] },
  charon: { meanMax: 3, maxMax: 5, edgeMax: 3, oldMean: 20, rock: [-0.02, 0.02] },
};
const SYNC = Object.keys(AUDIT);

test('coverage: every moon but Earth has a row; rate = |W rate|', () => {
  const tableIds = Object.keys(F.ECC_FALLBACK).sort();
  const moonIds = MOONS.map(m => m.n.toLowerCase())
    .filter(id => id !== 'moon').sort();
  assert.deepEqual(tableIds, moonIds,
    'ECC_FALLBACK covers every scene moon except Earth\'s');
  assert.equal(SYNC.length, 22, '22 synchronous moons audited');
  for (const id of SYNC) {
    assert.ok(F.SURF_SPIN[id].sync, `${id} is synchronous`);
    /* Mean motion pinned equal to the SURF_SPIN W rate magnitude:
     * spin and orbit mean longitude cannot drift apart. Negative
     * W (Uranian moons, Triton) still advances M positively
     * around the orbit's own angular momentum (I > 90 deg). */
    assert.equal(F.ECC_FALLBACK[id][6], Math.abs(F.SURF_SPIN[id].rate),
      `${id} mean motion ${F.ECC_FALLBACK[id][6]} == |W rate|`);
    if (F.SURF_SPIN[id].rate < 0)
      assert.ok(F.ECC_FALLBACK[id][2] > 90, `${id} retrograde I > 90`);
    /* Cache coverage exists in-repo for every converted moon. */
    const rows = rowsOf(id);
    assert.equal(rows.length, 4321, `${id} cache rows`);
    assert.equal(rows[2160][0], 2461425.5, `${id} midpoint JD`);
  }
  assert.ok(Math.abs(F.ECC_FALLBACK.nereid[6] - 360 / 360.133039) < 1e-12,
    'nereid mean motion is the JPL mean period');
});

test('rows reproduce osculating elements from cache midpoint state', () => {
  const muSeg = eph.slice(eph.indexOf('const MOON_MU={'),
    eph.indexOf(']};', eph.indexOf('const MOON_MU={')) + 2);
  const MOON_MU = eval('(' + muSeg.slice('const MOON_MU='.length) + ')');
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => Math.hypot(...a);
  for (const id of Object.keys(F.ECC_FALLBACK)) {
    const mid = rowsOf(id)[2160], r = mid.slice(1, 4), v = mid.slice(4, 7);
    const mu = MOON_MU[id][0] + MOON_MU[id][1];
    const h = cross(r, v), hh = h.map(x => x / norm(h)), rn = norm(r);
    const ev = cross(v, h).map((x, i) => x / mu - r[i] / rn), e = norm(ev);
    const a = -mu / (2 * (dot(v, v) / 2 - mu / rn));
    const I = Math.acos(hh[2]) / D2R;
    const nv = [-h[1], h[0], 0], nh = nv.map(x => x / norm(nv));
    const Om = ((Math.atan2(nh[1], nh[0]) / D2R) + 360) % 360;
    const eh = ev.map(x => x / e), rh = r.map(x => x / rn);
    const w = ((Math.atan2(dot(cross(nh, eh), hh), dot(nh, eh)) / D2R)
      + 360) % 360;
    const nu = Math.atan2(dot(cross(eh, rh), hh), dot(eh, rh));
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2),
      Math.sqrt(1 + e) * Math.cos(nu / 2));
    let M = ((E - e * Math.sin(E)) / D2R) % 360; if (M < 0) M += 360;
    const row = F.ECC_FALLBACK[id];
    const angDiff = (x, y) => Math.abs(((x - y + 540) % 360) - 180);
    assert.ok(Math.abs(row[0] - a) < 0.01, `${id} a ${row[0]} vs ${a}`);
    assert.ok(Math.abs(row[1] - e) < 1e-7, `${id} e`);
    assert.ok(angDiff(row[2], I) < 1e-5, `${id} I`);
    assert.ok(angDiff(row[3], Om) < 1e-5, `${id} node`);
    assert.ok(angDiff(row[4], w) < 1e-5, `${id} omega`);
    assert.ok(angDiff(row[5], M) < 1e-5, `${id} M0`);
  }
});

/* Old polish16 circle, recomputed in-test for scale. */
function oldCircle(id, distKm, ms) {
  const X = F.surfBasis(id, ms).X;
  return [-distKm * X[0],
    -distKm * (-X[1] * Math.sin(EPS) + X[2] * Math.cos(EPS)),
    -distKm * (-X[1] * Math.cos(EPS) - X[2] * Math.sin(EPS))];
}

test('audit vs held-out cache rows: before circle vs after Kepler', () => {
  for (const id of SYNC) {
    const rows = rowsOf(id), mr = mrOf(id), b = AUDIT[id];
    let sum = 0, max = 0, oldSum = 0, n = 0;
    /* Offset sampling: midpoint anchor row 2160 never audited. */
    for (let i = 12; i < rows.length; i += 24) {
      const r = rows[i], ms = msAtJD(r[0]), truth = [r[1], r[3], -r[2]];
      const err = dist(F.moonOffsetKm(mr, ms), truth); /* no cache */
      sum += err; max = Math.max(max, err); n++;
      oldSum += dist(oldCircle(id, mnOf(id).dist, ms), truth);
    }
    assert.ok(sum / n < b.meanMax,
      `${id} fallback mean err ${Math.round(sum / n)} km`);
    assert.ok(max < b.maxMax, `${id} fallback max err ${Math.round(max)} km`);
    assert.ok(Math.abs(oldSum / n - b.oldMean) < 0.05 * b.oldMean + 2,
      `${id} old circle mean ${Math.round(oldSum / n)} ~ ${b.oldMean} km`);
    if (id === 'triton') {
      /* Disclosed (polish22): precessing ellipse still audits
       * worse than the circle in-window on mean (115 vs 83 km;
       * plane error removed, osculating a/e bias remains —
       * polish22.md); swing and rock restored regardless. */
      assert.ok(sum / n > oldSum / n,
        `${id} disclosed regression ${Math.round(sum / n)} > ${Math.round(oldSum / n)} km`);
    } else {
      assert.ok(sum / n < oldSum / n,
        `${id} Kepler ${Math.round(sum / n)} beats circle ${Math.round(oldSum / n)} km`);
    }
    for (const r of [rows[0], rows[rows.length - 1]]) {
      const err = dist(F.moonOffsetKm(mr, msAtJD(r[0])),
        [r[1], r[3], -r[2]]);
      assert.ok(err < b.edgeMax, `${id} edge jump ${Math.round(err)} km`);
    }
  }
});

test('swing, speed ratio and libration rock restored (2035)', () => {
  for (const id of SYNC) {
    const mn = mnOf(id), mr = mrOf(id), row = F.ECC_FALLBACK[id];
    const per = Math.abs(mn.per);
    const span = Math.min(400, Math.max(2 * per, 30));
    let rMin = Infinity, rMax = 0, vMin = Infinity, vMax = 0;
    let lo = Infinity, hi = -Infinity;
    for (let d = 0; d < span; d += per / 720) {
      const ms = Date.UTC(2035, 0, 1) + d * 86400000;
      const p = F.moonOffsetKm(mr, ms);
      const r = Math.hypot(...p);
      rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
      const v = dist(p, F.moonOffsetKm(mr, ms + 3600000)) / 3600;
      vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
      const ecl = [p[0], -p[2], p[1]];
      const eq = [ecl[0],
        Math.cos(EPS) * ecl[1] - Math.sin(EPS) * ecl[2],
        Math.sin(EPS) * ecl[1] + Math.cos(EPS) * ecl[2]];
      const bs = F.surfBasis(id, ms);
      const u = eq.map(x => -x / Math.hypot(...eq));
      const lon = Math.atan2(dot(u, bs.Y), dot(u, bs.X)) / D2R;
      lo = Math.min(lo, lon); hi = Math.max(hi, lon);
    }
    /* Radius reaches the ellipse's periapsis/apoapsis, not the
     * frozen catalogue distance. */
    assert.ok(Math.abs(rMin - row[0] * (1 - row[1])) < 0.002 * row[0],
      `${id} periapsis ${Math.round(rMin)} km`);
    assert.ok(Math.abs(rMax - row[0] * (1 + row[1])) < 0.002 * row[0],
      `${id} apoapsis ${Math.round(rMax)} km`);
    if (row[1] > 0.003)
      assert.ok(rMax - rMin > 0.9 * 2 * row[0] * row[1],
        `${id} swing ${Math.round(rMax - rMin)} km`);
    /* Vis-viva speed ratio (1+e)/(1-e). */
    const expect = (1 + row[1]) / (1 - row[1]);
    assert.ok(Math.abs(vMax / vMin - expect) < 0.01 + 0.2 * (expect - 1),
      `${id} speed ratio ${(vMax / vMin).toFixed(4)} ~ ${expect.toFixed(4)}`);
    /* Sub-parent longitude rocks over the measured range (span
     * is the equation-of-centre libration; Mimas/Phobos/Tethys
     * ranges are offset by their W-series periodic terms
     * drifting against the fixed ellipse by 2035 — disclosed
     * in polish21.md). */
    const [rlo, rhi] = AUDIT[id].rock;
    assert.ok(Math.abs(lo - rlo) < 0.35 && Math.abs(hi - rhi) < 0.35,
      `${id} rock ${lo.toFixed(2)}..${hi.toFixed(2)} ~ ${rlo}..${rhi} deg`);
    if (row[1] > 0.003)
      /* Span ~230*e deg (equation of centre) for most; Phobos
       * ~76*e since polish22 — its W-series forced physical
       * libration (~1.1 deg) partly cancels the optical rock
       * once periapsis precesses with the spin series. */
      assert.ok(hi - lo > 60 * row[1],
        `${id} rock span ${(hi - lo).toFixed(2)} deg for e=${row[1]}`);
  }
});

test('wiring: panels and labels teach the eccentric fallback', () => {
  assert.match(app, /var ECC_FALLBACK=\{/);
  assert.match(app, /var ef=ECC_FALLBACK\[id\];/);
  assert.match(app,
    /their real eccentric Kepler orbits outside it, periapsis–apoapsis swings included for every moon/);
  assert.match(app, /Callisto 1\.869M–1\.896M km, Europa 665k–677k km/);
  assert.match(app, /'Calculated — eccentric Kepler orbit'/);
  assert.match(app, /'eccentric Kepler orbit'/);
  assert.match(app, /distance from Jupiter swings from 1\.869M to 1\.896M km/);
  assert.match(app, /swings its distance from Jupiter between 665k and 677k km/);
  assert.match(app, /swings its distance from Saturn between 183k and 189k km/);
});
