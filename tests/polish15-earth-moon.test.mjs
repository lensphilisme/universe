/* Polish15 — Earth IERS CIP/GAST pole + Moon libration.
 * Polish14 left two honest limits: Earth stayed in the degenerate
 * GMST frame (pole fixed at the J2000 pole, prime meridian at
 * RA = GMST in J2000 coordinates — wrong by the accumulated
 * precession: pole 0.151 deg off and Greenwich direction 0.346 deg
 * off at 2026, growing 0.013 deg/yr), and the Moon's face was
 * locked to Earth by construction (sub-Earth longitude exactly 0,
 * deleting libration's +-7.9 deg lon / +-6.7 deg lat rock).
 * Earth now reads one IERS frame evaluator (earthFrameEq: IAU 2006
 * precession + truncated IAU 2000 nutation + GAST) through
 * poleAtDeg / primeMeridianDeg / surfBasis, and the Moon spins on
 * its tabulated IAU 2009 mean-Earth W series (pck00010 BODY301)
 * in the (Q,P,QxP) triad, so libration against the live Earth
 * direction is real. These tests execute the production functions
 * extracted from app.js against independent IERS/IAU math and
 * Astronomy Engine (vendored lib) as an oracle. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const Astronomy = createRequire(import.meta.url)('../lib/astronomy.browser.min.js');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const J2000 = Date.UTC(2000, 0, 1, 12);
const S = x => Math.sin(x * D2R), C = x => Math.cos(x * D2R);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sepDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / D2R;

/* Execute production pole tables + earthFrameEq + poleAtDeg +
 * SURF_SPIN + primeMeridianDeg + surfBasis, not copies. */
const segA = app.slice(app.indexOf('var SPIN_POLE={'),
  app.indexOf('/* Pole (RA/Dec deg'));
const segB = app.slice(app.indexOf('var SURF_SPIN={'),
  app.indexOf('function surfAltAz'));
const { poleAtDeg, earthFrameEq, gmstDeg, primeMeridianDeg, surfBasis, SURF_SPIN, ttMinusClockSec, polarMotionArcsec } =
  new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
    segA + segB +
    ';return {poleAtDeg,earthFrameEq,gmstDeg,primeMeridianDeg,surfBasis,SURF_SPIN,ttMinusClockSec,polarMotionArcsec};')(
    D2R, Math.cos(EPS), Math.sin(EPS), J2000, () => null);
const D2026 = 9846; /* 2026-12-16 12:00 UTC */

test('Earth pole is the IERS CIP, not the J2000 pole', () => {
  /* Independent check: IERS Conventions Table 5.2a/b X,Y polynomial
   * (IAU 2006 precession) + largest nutation term each
   * (-6.844318 sin Omega / +9.205233 cos Omega arcsec). Production
   * uses the zeta/theta/z + dpsi/deps matrix form; the two must
   * agree to the truncated-nutation level (< ~1 arcsec). */
  for (const d of [0, D2026, 18262, -36525, 36525]) {
    const T = d / 36525, om = 125.04452 - 1934.136261 * T;
    const xPoly = -0.016617 + 2004.191898 * T - 0.4297829 * T * T
      - 0.19861834 * T ** 3 + 7.578e-6 * T ** 4 + 5.9285e-6 * T ** 5
      - 6.844318 * S(om);
    const yPoly = -0.006951 - 0.025896 * T - 22.4072747 * T * T
      + 0.00190059 * T ** 3 + 0.001112526 * T ** 4 + 1.358e-7 * T ** 5
      + 9.205233 * C(om);
    const f = earthFrameEq(d, new Array(9));
    /* Polish17: f[6..8] is the ITRS pole; reconstruct the CIP
     * (CIP = xp X - yp Y + Z in ITRS coordinates) before comparing
     * with the IERS CIP polynomial. */
    const [xp, yp] = polarMotionArcsec(d, [0, 0]);
    const AS = D2R / 3600;
    let cip = [0, 1, 2].map(i => f[6 + i] + xp * AS * f[i] - yp * AS * f[3 + i]);
    const cl = Math.hypot(...cip); cip = cip.map(v => v / cl);
    assert.ok(Math.abs(cip[0] * 206264.806 - xPoly) < 1,
      `d=${d} CIP X ${cip[0] * 206264.806} vs IERS poly ${xPoly} arcsec`);
    assert.ok(Math.abs(cip[1] * 206264.806 - yPoly) < 1,
      `d=${d} CIP Y ${cip[1] * 206264.806} vs IERS poly ${yPoly} arcsec`);
  }
  /* Headline numbers: 0.151 deg from the J2000 pole at 2026 (the
   * old drawn pole), only nutation-scale (0.0021 deg) at J2000. */
  const p26 = poleAtDeg('earth', D2026, [0, 0]);
  assert.ok(Math.abs(p26[0] - 0.585) < 0.01 && Math.abs(p26[1] - 89.849) < 0.01,
    `CIP at 2026 RA/Dec ${p26}`);
  assert.ok(Math.abs((90 - p26[1]) - 0.151) < 0.005, 'pole 0.151 deg from J2000 pole');
  const p00 = poleAtDeg('earth', 0, [0, 0]);
  assert.ok(Math.abs((90 - p00[1]) - 0.0021) < 0.001,
    `at J2000 only nutation offsets the CIP (${90 - p00[1]} deg)`);
  /* Precession keeps going: ~0.56 deg by 2100, finite at +-1000 yr. */
  assert.ok(Math.abs((90 - poleAtDeg('earth', 36525, [0, 0])[1]) - 0.557) < 0.01);
  for (const d of [-365250, 365250]) {
    const f = earthFrameEq(d, new Array(9));
    assert.ok(f.every(Number.isFinite), `earth frame finite d=${d}`);
    assert.ok(Math.abs(Math.hypot(f[6], f[7], f[8]) - 1) < 1e-12);
  }
});

test('Earth basis is orthonormal; Greenwich left the GMST direction', () => {
  for (const d of [0, D2026, D2026 + 0.37, -10000, 36525]) {
    const f = earthFrameEq(d, new Array(9));
    const X = f.slice(0, 3), Y = f.slice(3, 6), Z = f.slice(6, 9);
    for (const v of [X, Y, Z])
      assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-12, `unit d=${d}`);
    assert.ok(Math.abs(dot(X, Y)) < 1e-12 && Math.abs(dot(X, Z)) < 1e-12
      && Math.abs(dot(Y, Z)) < 1e-12, `orthogonal d=${d}`);
    /* surfBasis returns the same basis (one evaluator). */
    const b = surfBasis('earth', J2000 + d * 86400000);
    assert.deepEqual([...b.X, ...b.Y, ...b.Z], f);
    /* Triad (Q,P) + W reconstructs the Greenwich meridian exactly,
     * including near J2000 where the CIP RA swings. */
    const [ra, dec] = poleAtDeg('earth', d, [0, 0]);
    const P = [C(dec) * C(ra), C(dec) * S(ra), S(dec)];
    const Q = [-S(ra), C(ra), 0];
    const PxQ = [P[1] * Q[2] - P[2] * Q[1], P[2] * Q[0] - P[0] * Q[2],
      P[0] * Q[1] - P[1] * Q[0]];
    const w = primeMeridianDeg('earth', d);
    const recon = Q.map((q, i) => q * C(w) + PxQ[i] * S(w));
    assert.ok(Math.hypot(...recon.map((v, i) => v - X[i])) < 1e-11, `triad+W = Greenwich d=${d}`);
    assert.ok(Math.hypot(...P.map((v, i) => v - Z[i])) < 1e-11, `poleAtDeg = ITRS-pole vector d=${d}`);
  }
  /* The old frame's Greenwich direction [cos GMST, sin GMST, 0] is
   * 0.346 deg from the true meridian at 2026 (mean equinox of date
   * precessed in RA) — the terminator error this batch removes. */
  const f = earthFrameEq(D2026, new Array(9));
  const g = gmstDeg(D2026);
  assert.ok(Math.abs(sepDeg(f.slice(0, 3), [C(g), S(g), 0]) - 0.346) < 0.005,
    `Greenwich sep from old GMST dir ${sepDeg(f.slice(0, 3), [C(g), S(g), 0])}`);
  /* One sidereal day later the meridian returns to itself. */
  const sid = 360 / 360.98564736629;
  const f2 = earthFrameEq(D2026 + sid, new Array(9));
  assert.ok(sepDeg(f.slice(0, 3), f2.slice(0, 3)) < 0.001,
    'Greenwich returns after one sidereal day');
  /* Cache/out ownership: mutating a returned array cannot corrupt
   * the next evaluation at the same d. */
  const a = earthFrameEq(D2026, new Array(9)); a[0] = 99;
  assert.notEqual(earthFrameEq(D2026, new Array(9))[0], 99);
});

test('Earth Sun alt/az at LC-39A matches Astronomy Engine (old frame did not)', () => {
  const lat = 28.6084 * D2R, lon = -80.6043 * D2R;
  const altAz = (basis, dir) => {
    const vbf = [dot(dir, basis.X), dot(dir, basis.Y), dot(dir, basis.Z)];
    const E = [-Math.sin(lon), Math.cos(lon), 0];
    const N = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
    const U = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    return [Math.asin(dot(vbf, U)) / D2R,
      ((Math.atan2(dot(vbf, E), dot(vbf, N)) / D2R) + 360) % 360];
  };
  for (const ms of [Date.UTC(2026, 11, 16, 17), Date.UTC(2026, 5, 21, 16, 30),
                    Date.UTC(2016, 10, 1, 17) /* polish16: leap-era UT1 epoch (2050 UT1 is a prediction, AE diverges) */]) {
    const gv = Astronomy.GeoVector('Sun', new Date(ms), false);
    const l = Math.hypot(gv.x, gv.y, gv.z);
    const dir = [gv.x / l, gv.y / l, gv.z / l]; /* EQJ ~ GCRS */
    const [alt, az] = altAz(surfBasis('earth', ms), dir);
    const obs = new Astronomy.Observer(28.6084, -80.6043, 0);
    const eq = Astronomy.Equator('Sun', new Date(ms), obs, true, true);
    const hor = Astronomy.Horizon(new Date(ms), obs, eq.ra, eq.dec);
    assert.ok(Math.abs(alt - hor.altitude) < 0.02,
      `${new Date(ms).toISOString()} alt ${alt} vs AE ${hor.altitude}`);
    assert.ok(Math.abs(az - hor.azimuth) < 0.02,
      `${new Date(ms).toISOString()} az ${az} vs AE ${hor.azimuth}`);
    /* The pre-polish15 GMST basis would miss azimuth by >0.2 deg. */
    const d = (ms - J2000) / 86400000, g = gmstDeg(d) * D2R;
    const old = { X: [Math.cos(g), Math.sin(g), 0],
      Y: [-Math.sin(g), Math.cos(g), 0], Z: [0, 0, 1] };
    if (ms > Date.UTC(2020, 0, 1))
      assert.ok(Math.abs(altAz(old, dir)[1] - hor.azimuth) > 0.2,
        'old GMST frame azimuth error was real');
  }
});

test('Moon W is the IAU 2009 mean-Earth series, not a sub-Earth lock', () => {
  assert.deepEqual(SURF_SPIN.moon, { w0: 38.3213, rate: 13.17635815 },
    'Moon carries tabulated W (pck00010 BODY301_PM)');
  assert.ok(!('sync' in SURF_SPIN.moon), 'Moon no longer sync-locked');
  /* Independent pck00010 evaluation: W = 38.3213 + 13.17635815 d
   * + sum BODY301_NUT_PREC_PM[i] sin(Ei). */
  const pm = [3.5610, 0.1208, -0.0642, 0.0158, 0.0252, -0.0066, -0.0047,
    -0.0046, 0.0028, 0.0052, 0.0040, 0.0019, -0.0044];
  const eArgs = T => [125.045 - 1935.5364525 * T, 250.089 - 3871.072905 * T,
    260.008 + 475263.3328725 * T, 176.625 + 487269.629985 * T,
    357.529 + 35999.0509575 * T, 311.589 + 964468.49931 * T,
    134.963 + 477198.869325 * T, 276.617 + 12006.300765 * T,
    34.226 + 63863.5132425 * T, 15.134 - 5806.6093575 * T,
    119.743 + 131.84064 * T, 239.961 + 6003.1503825 * T,
    25.053 + 473327.79642 * T];
  for (const d of [0, D2026, -5000.25, 36525]) {
    /* Polish16: d is the UTC clock, W is evaluated at TT. */
    const dTT = d + ttMinusClockSec(d) / 86400;
    let w = 38.3213 + 13.17635815 * dTT;
    eArgs(dTT / 36525).forEach((e, i) => { w += pm[i] * S(e); });
    w = ((w % 360) + 360) % 360;
    assert.ok(Math.abs(primeMeridianDeg('moon', d) - w) < 1e-9,
      `Moon W d=${d}: ${primeMeridianDeg('moon', d)} vs pck ${w}`);
  }
  /* Steady spin: one sidereal month (27.321661 d) returns W. */
  const w0 = primeMeridianDeg('moon', D2026);
  const w1 = primeMeridianDeg('moon', D2026 + 360 / 13.17635815);
  assert.ok(Math.abs(((w1 - w0 + 540) % 360) - 180) < 0.1,
    'Moon W period is the sidereal month (E-terms drift it ~0.07 deg)');
});

test('Moon libration is real: sub-Earth point rocks +-7.9 / +-6.7 deg', () => {
  let maxLon = 0, maxLat = 0, maxDLon = 0, maxDLat = 0;
  for (let k = 0; k <= 120; k++) {
    const ms = Date.UTC(2026, 11, 16, 12) + k * 0.5 * 86400000;
    const gv = Astronomy.GeoVector('Moon', new Date(ms), false);
    const l = Math.hypot(gv.x, gv.y, gv.z);
    const dir = [-gv.x / l, -gv.y / l, -gv.z / l]; /* Moon -> Earth, EQJ */
    const b = surfBasis('moon', ms);
    const lon = Math.atan2(dot(dir, b.Y), dot(dir, b.X)) / D2R;
    const lat = Math.asin(Math.max(-1, Math.min(1, dot(dir, b.Z)))) / D2R;
    const lib = Astronomy.Libration(new Date(ms));
    maxLon = Math.max(maxLon, Math.abs(lon));
    maxLat = Math.max(maxLat, Math.abs(lat));
    maxDLon = Math.max(maxDLon, Math.abs(lon - lib.elon));
    maxDLat = Math.max(maxDLat, Math.abs(lat - lib.elat));
    if (k === 0) /* 2026-12-16: well off the old lon=0 lock */
      assert.ok(Math.abs(lon - (-7.16)) < 0.05 && Math.abs(lat - (-2.63)) < 0.1,
        `sub-Earth point ${lon.toFixed(2)}, ${lat.toFixed(2)} (was 0, lat by construction)`);
  }
  assert.ok(maxLon > 7.5 && maxLon < 8.2, `libration lon amplitude ${maxLon.toFixed(2)}`);
  assert.ok(maxLat > 6.3 && maxLat < 7.1, `libration lat amplitude ${maxLat.toFixed(2)}`);
  assert.ok(maxDLon < 0.05 && maxDLat < 0.1,
    `matches Astronomy Engine Libration (max diff ${maxDLon.toFixed(3)}/${maxDLat.toFixed(3)} deg)`);
});

test('one evaluator wired into every view; panels teach it', () => {
  /* Canonical/surface basis branches. */
  assert.match(app, /var ef=earthFrameEq\(d\); \/\* polish15\/17: IERS CIP\/GAST \+ polar-motion \(ITRS\) basis/);
  assert.doesNotMatch(app, /return \{X:\[Math\.cos\(g\),Math\.sin\(g\),0\]/,
    'J2000-pole GMST basis is gone');
  assert.doesNotMatch(app, /surfGMST\(J2000\+d\*86400000\)\/D2R-90/,
    'W = GMST-90 is gone');
  assert.doesNotMatch(app, /moon:\{sync:'earth'\}/, 'Moon sync lock is gone');
  /* Observatory: Moon spins in the triad like Nereid; since
   * polish16 every synchronous moon does too (libration). */
  assert.match(app, /spinBasisQuat\(poleAtDeg\(_mid2,d,null,ttSec\),mr\.spinQuat\)/);
  assert.match(app, /primeMeridianDeg\(_mid2,d,ttSec\)\*D2R/);
  assert.doesNotMatch(app, /_spinX\.copy\(mr\.mesh\.position\)/,
    'sub-parent lock is gone (polish16)');
  /* Earth spin group + sky pole read the ITRS pole through poleAtDeg. */
  assert.match(app, /if\(id==='earth'\)\{var ef=earthFrameEq\(d\);/);
  assert.match(app, /spinBasisQuat\(poleAtDeg\(id,d,null,ttSec\),rec\.spinG\.quaternion\)/);
  /* Panels teach precession and libration with the real numbers. */
  assert.match(app, /precesses — one full circle in about 25,800 years/);
  assert.match(app, /libration rocks that face by up to ±7\.9° in longitude and ±6\.7° in latitude/);
  assert.match(app, /59% of its surface/);
  /* Per-frame path allocates nothing new: caller-owned out, cache. */
  assert.match(app, /function earthFrameEq\(d,out\)\{/);
  assert.match(app, /_earthFrameCacheD=d;/);
});
