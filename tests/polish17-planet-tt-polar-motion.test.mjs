/* Polish17 — planet-position TT argument + polar motion.
 * Polish16 left two honest limits: planet Keplerian positions still
 * took the UTC clock as their argument, and polar motion (~0.3
 * arcsec) was unmodelled. Auditing the first found it was three
 * paths, not one: (1) the Keplerian-elements fallback evaluated
 * epoch-J2000-TDB elements at UTC (Mercury up to 0.0033 deg behind
 * its TT position); (2) Astronomy Engine, handed a UTC Date,
 * converts with its own Espenak-Meeus DeltaT model — 75.64 s at
 * 2026-12-16 vs the real DeltaT 69.29 s, a 6.5 s systematic
 * (257 km of Mercury, 6.4 km of Moon); (3) the SPICE/Horizons cache
 * converted UTC->TDB with a fixed +69.184 s, exact only in the
 * TAI-UTC = 37 s era (5 s overshoot at J2000, 18 s in 1980).
 * Now every position path takes TT: elements at d + (TT-UTC),
 * Astronomy Engine via AstroTime.FromTerrestrialTime(exact TT),
 * cache via the leap-second table. Earth frame: earthFrameEq now
 * rotates TIRS -> ITRS by polar motion xp/yp (IERS Bulletin A
 * annual+Chandler formula + secular mean-pole drift), so the drawn
 * pole is the geographic (ITRS) pole the texture registers to, not
 * the CIP 0.36 arcsec away. These tests execute the production
 * functions extracted from app.js / universe-ephemeris.js against
 * Bulletin A values and Astronomy Engine as oracles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const ephSrc = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const Astronomy = createRequire(import.meta.url)('../lib/astronomy.browser.min.js');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R, AS = D2R / 3600;
const J2000 = Date.UTC(2000, 0, 1, 12);
const AU_KM = 149597870.7;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sepDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1,
  dot(a, b) / Math.hypot(...a) / Math.hypot(...b)))) / D2R;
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
const segM = app.slice(app.indexOf('function moonOffsetKm'),
  app.indexOf('function addKm'));
const F = new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
  'Astronomy', 'THREE', 'window', 'UScale', 'dispDist', 'AU_KM',
  segA + segK + segB + segM +
  ';return {earthFrameEq,polarMotionArcsec,ttMinusClockSec,poleAtDeg,' +
  'keplerAU,keplerPos,astroTimeTT,moonOffsetKm,surfBasis,primeMeridianDeg};')(
  D2R, Math.cos(EPS), Math.sin(EPS), J2000, () => null, Astronomy,
  { Vector3: V3 }, {},
  { AU_KM, circularOffset: (r, a) => [r * Math.cos(a), 0, r * Math.sin(a)] },
  a => a * 20, AU_KM);
const dOf = iso => (Date.parse(iso) - J2000) / 86400000;

test('polar motion model matches IERS Bulletin A at its anchor', () => {
  /* Bulletin A Vol. XXXIX No. 046 (12 Nov 2026): observed
   * 2026-11-12 xp = 0.12414, yp = 0.32322 arcsec; prediction table
   * 2026-12-16 xp = 0.0922, yp = 0.3484. The bulletin warns its
   * extension formula does not reproduce the table exactly. */
  const [x0, y0] = F.polarMotionArcsec(dOf('2026-11-12T00:00Z'), [0, 0]);
  assert.ok(Math.abs(x0 - 0.12414) < 0.003, `xp anchor ${x0}`);
  assert.ok(Math.abs(y0 - 0.32322) < 0.003, `yp anchor ${y0}`);
  const [x1, y1] = F.polarMotionArcsec(dOf('2026-12-16T00:00Z'), [0, 0]);
  assert.ok(Math.abs(x1 - 0.0922) < 0.004, `xp 2026-12-16 ${x1}`);
  assert.ok(Math.abs(y1 - 0.3484) < 0.004, `yp 2026-12-16 ${y1}`);
  /* Magnitude today ~0.36 arcsec = ~11 m at the surface — the
   * offset the old CIP-as-geographic-pole frame carried. */
  assert.ok(Math.abs(Math.hypot(x1, y1) - 0.363) < 0.005);
  /* Annual + Chandler wobble is real motion, not a constant:
   * xp swings > 0.2 arcsec over 2026-2027. */
  let mn = 9, mx = -9;
  for (let i = 0; i < 730; i++) {
    const [x] = F.polarMotionArcsec(dOf('2026-01-01T00:00Z') + i, [0, 0]);
    mn = Math.min(mn, x); mx = Math.max(mx, x);
  }
  assert.ok(mx - mn > 0.2, `xp swing 2026-27 ${(mx - mn).toFixed(3)} arcsec`);
  /* Bounded and finite across the warp range (secular drift
   * included; Chandler phase far from the anchor is disclosed
   * model error, not a blow-up). */
  let worst = 0;
  for (let y = 1900; y <= 2100; y++)
    for (let m = 0; m < 12; m++) {
      const [x, yy] = F.polarMotionArcsec(
        dOf(`${y}-${String(m + 1).padStart(2, '0')}-15T00:00Z`), [0, 0]);
      assert.ok(Number.isFinite(x) && Number.isFinite(yy));
      worst = Math.max(worst, Math.abs(x), Math.abs(yy));
    }
  assert.ok(worst < 0.8, `worst |xp/yp| 1900-2100 ${worst.toFixed(3)} arcsec`);
});

test('Earth basis is ITRS: CIP sits at (xp, -yp) from the drawn pole', () => {
  for (const iso of ['2026-12-16T12:00Z', '2000-01-01T12:00Z',
                     '2050-06-01T00:00Z', '1980-03-01T00:00Z']) {
    const d = dOf(iso);
    const f = F.earthFrameEq(d, new Array(9));
    const X = f.slice(0, 3), Y = f.slice(3, 6), Z = f.slice(6, 9);
    for (const v of [X, Y, Z])
      assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-12, `unit ${iso}`);
    assert.ok(Math.abs(dot(X, Y)) < 1e-12 && Math.abs(dot(X, Z)) < 1e-12
      && Math.abs(dot(Y, Z)) < 1e-12, `orthogonal ${iso}`);
    /* Reconstruct the CIP from the ITRS basis: by definition its
     * ITRS coordinates are (xp, -yp, ~1) arcsec — xp toward the
     * Greenwich meridian, yp toward 90 deg west. A sign flip in
     * either rotation fails this. */
    const [xp, yp] = F.polarMotionArcsec(d, [0, 0]);
    let cip = [0, 1, 2].map(i => Z[i] + xp * AS * X[i] - yp * AS * Y[i]);
    const cl = Math.hypot(...cip); cip = cip.map(v => v / cl);
    assert.ok(Math.abs(dot(cip, X) / AS - xp) < 0.001,
      `${iso} CIP x ${dot(cip, X) / AS} vs xp ${xp}`);
    assert.ok(Math.abs(dot(cip, Y) / AS + yp) < 0.001,
      `${iso} CIP y ${dot(cip, Y) / AS} vs -yp ${-yp}`);
    /* Drawn pole is hypot(xp,yp) from the CIP — before polish17
     * this separation was 0 by construction (wrong pole). */
    const sep = Math.acos(Math.max(-1, Math.min(1, dot(cip, Z)))) / AS;
    assert.ok(Math.abs(sep - Math.hypot(xp, yp)) < 0.001,
      `${iso} pole-CIP sep ${sep} vs ${Math.hypot(xp, yp)} arcsec`);
    /* One evaluator: surfBasis and poleAtDeg read the same basis,
     * triad + W still reconstructs the Greenwich meridian. */
    const b = F.surfBasis('earth', J2000 + d * 86400000);
    assert.deepEqual([...b.X, ...b.Y, ...b.Z], f);
    const [ra, dec] = F.poleAtDeg('earth', d, [0, 0]);
    const P = [Math.cos(dec * D2R) * Math.cos(ra * D2R),
               Math.cos(dec * D2R) * Math.sin(ra * D2R), Math.sin(dec * D2R)];
    assert.ok(Math.hypot(...P.map((v, i) => v - Z[i])) < 1e-11,
      `poleAtDeg = ITRS pole ${iso}`);
  }
});

test('Keplerian elements are evaluated at TT, not the UTC clock', () => {
  /* Independent element propagation at a stated argument. */
  const elementsAU = (el, dArg) => {
    const n = 360 / el.period;
    let M = ((el.L - el.lp) + n * dArg) % 360; if (M < 0) M += 360; M *= D2R;
    const e = el.e; let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const xp = el.a * (Math.cos(E) - e), yp = el.a * Math.sqrt(1 - e * e) * Math.sin(E);
    const w = (el.lp - el.om) * D2R, om = el.om * D2R, I = el.I * D2R;
    const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(om),
          so = Math.sin(om), ci = Math.cos(I), si = Math.sin(I);
    const x = (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp;
    const y = (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp;
    const z = (sw * si) * xp + (cw * si) * yp;
    return [x, z, -y];
  };
  const ceres = { id: 'ceres', a: 2.767, e: 0.0758, I: 10.59, L: 153.6,
                  lp: 153.4, om: 80.3, period: 1681.6 };
  const mercuryEl = { a: 0.38709927, e: 0.20563593, I: 7.005, L: 252.251,
                      lp: 77.458, om: 48.331, period: 87.969 }; /* no id: elements path */
  for (const iso of ['2026-12-16T12:00Z', '1980-06-01T00:00Z', '2000-01-01T12:00Z']) {
    const d = dOf(iso), dTT = d + F.ttMinusClockSec(d) / 86400;
    for (const el of [ceres, mercuryEl]) {
      const got = F.keplerAU(el, d).toArray();
      const wantTT = elementsAU(el, dTT), wantUTC = elementsAU(el, d);
      assert.ok(Math.hypot(...got.map((v, i) => v - wantTT[i])) < 1e-12,
        `${iso} ${el.id || 'mercury-el'} at TT`);
      assert.ok(sepDeg(got, wantUTC) > 0.0001,
        `${iso} ${el.id || 'mercury-el'} left the UTC-argument position`);
    }
  }
  /* Shift scale: Mercury ~0.0023 deg at this epoch (mean-motion
   * value 0.0033 deg, slower near aphelion), Ceres ~0.00019 deg. */
  const d = dOf('2026-12-16T12:00Z');
  const mShift = sepDeg(F.keplerAU(mercuryEl, d).toArray(),
                        F.keplerAU(mercuryEl, d - 69.184 / 86400).toArray());
  assert.ok(mShift > 0.0015 && mShift < 0.005, `Mercury TT shift ${mShift} deg`);
  const cShift = sepDeg(F.keplerAU(ceres, d).toArray(),
                        F.keplerAU(ceres, d - 69.184 / 86400).toArray());
  assert.ok(cShift > 0.00012 && cShift < 0.0003, `Ceres TT shift ${cShift} deg`);
  /* keplerPos (observatory) carries the same TT argument. */
  const pos = F.keplerPos(ceres, d), au = F.keplerAU(ceres, d);
  assert.ok(Math.abs(pos.x - 20 * au.x) < 1e-12
    && Math.abs(pos.y - 20 * au.y) < 1e-12
    && Math.abs(pos.z - 20 * au.z) < 1e-12,
    'keplerPos = 20 x keplerAU (polish18 removed the 0.999 z flattening)');
});

test('Astronomy Engine positions take exact TT, not its DeltaT model', () => {
  const d = dOf('2026-12-16T12:00Z');
  /* AE's own UTC->TT conversion at this epoch: DeltaT 75.64 s vs
   * the real 69.29 s (polish16 model). Pin the divergence so the
   * bypass below is known to matter. */
  const aeDefault = (new Astronomy.AstroTime(new Date(J2000 + d * 86400000)).tt - d) * 86400;
  assert.ok(aeDefault > 74 && aeDefault < 77, `AE DeltaT model ${aeDefault} s`);
  assert.ok(Math.abs(F.astroTimeTT(d).tt - (d + 69.184 / 86400)) < 1e-12,
    'astroTimeTT is exact TT');
  /* Planet path: keplerAU(Mercury) = HelioVector at exact TT,
   * and > 100 km from the UTC-Date evaluation. */
  const mercury = { id: 'mercury', a: 0.38709927, e: 0.20563593, I: 7.005,
                    L: 252.251, lp: 77.458, om: 48.331, period: 87.969 };
  const got = F.keplerAU(mercury, d).toArray();
  const toScene = v => {
    const ye = v.y * Math.cos(EPS) + v.z * Math.sin(EPS);
    const ze = -v.y * Math.sin(EPS) + v.z * Math.cos(EPS);
    return [v.x, ze, -ye];
  };
  const wantTT = toScene(Astronomy.HelioVector('Mercury',
    Astronomy.AstroTime.FromTerrestrialTime(d + 69.184 / 86400)));
  assert.ok(Math.hypot(...got.map((v, i) => v - wantTT[i])) < 1e-12,
    'Mercury HelioVector at exact TT');
  const wantUTC = toScene(Astronomy.HelioVector('Mercury',
    new Date(J2000 + d * 86400000)));
  const diffKm = Math.hypot(...got.map((v, i) => v - wantUTC[i])) * AU_KM;
  assert.ok(diffKm > 100 && diffKm < 400,
    `Mercury TT vs AE-DeltaT position diff ${diffKm.toFixed(0)} km`);
  /* Moon fallback path: GeoVector at exact TT, > 5 km from the
   * UTC-Date evaluation (lunar motion over the 6.5 s DeltaT gap). */
  const ms = J2000 + d * 86400000;
  const mo = F.moonOffsetKm({ mn: { n: 'Moon' } }, ms);
  const gvTT = Astronomy.GeoVector('Moon',
    Astronomy.AstroTime.FromTerrestrialTime(d + 69.184 / 86400), false);
  const wantMoon = toScene(gvTT).map(v => v * AU_KM);
  assert.ok(Math.hypot(...mo.map((v, i) => v - wantMoon[i])) < 1e-6,
    'Moon GeoVector at exact TT');
  const gvUTC = Astronomy.GeoVector('Moon', new Date(ms), false);
  const utcMoon = toScene(gvUTC).map(v => v * AU_KM);
  const moonDiff = Math.hypot(...mo.map((v, i) => v - utcMoon[i]));
  assert.ok(moonDiff > 5 && moonDiff < 8,
    `Moon TT vs AE-DeltaT diff ${moonDiff.toFixed(2)} km`);
});

test('SPICE/Horizons cache converts UTC->TDB by the leap table', async () => {
  /* Load the real module with linear-motion rows whose nodes sit
   * at 1980-01-01 and J2000 (JD TDB), 1 km/s along x. */
  const jd1980 = 2444391.5, jdJ2000 = 2451545.0; /* 1980-06-01, clear of the leap boundary */
  const rows = [
    [jd1980, 0, 0, 0, 1, 0, 0],
    [jdJ2000, (jdJ2000 - jd1980) * 86400, 0, 0, 1, 0, 0],
    [jdJ2000 + 1, (jdJ2000 + 1 - jd1980) * 86400, 0, 0, 1, 0, 0],
  ];
  const routes = {
    'assets/data/spice/manifest.json': { bodies: { 'spice-earth': { file: 'spice-earth.json' } } },
    'assets/data/spice/spice-earth.json': { rows },
    'assets/data/ephemeris/manifest.json': {},
    'assets/data/ephemeris/voyager-manifest.json': {},
  };
  const window = {};
  const sandbox = { window, console, setTimeout, MessageChannel,
    fetch: async path => routes[String(path)]
      ? { ok: true, json: async () => routes[String(path)] }
      : { ok: false, json: async () => ({}) } };
  vm.createContext(sandbox);
  vm.runInContext(ephSrc, sandbox, { filename: 'universe-ephemeris.js' });
  const E = window.UniverseEphemeris;
  await E.start();
  /* The duplicated leap table agrees with app.js polish16 at every
   * sampled epoch, pre-1972 polynomial included. */
  for (const d of [-20000, -10228, -10227.5, -7305.5, -365.5, 0,
                   2191.5, 6209.5, 9846, 20000])
    assert.ok(Math.abs(E.ttMinusClockSec(d) - F.ttMinusClockSec(d)) < 1e-9,
      `TT-UTC tables agree d=${d}`);
  assert.equal(E.ttMinusClockSec(0), 64.184);
  assert.equal(E.ttMinusClockSec(dOf('1980-01-01T00:00Z')), 51.184);
  /* Node exactness: UTC ms of the J2000 TDB node is J2000-64.184 s.
   * The old fixed +69.184 s landed 5 km past the node. */
  const atJ2000 = E.get('spice-earth', J2000 - 64184);
  assert.ok(Math.abs(atJ2000[0] - (jdJ2000 - jd1980) * 86400) < 1e-6,
    `J2000 node x ${atJ2000[0]}`);
  const at1980 = E.get('spice-earth', Date.UTC(1980, 5, 1) - 51184);
  assert.ok(Math.abs(at1980[0]) < 1e-6, `1980 node x ${at1980[0]}`);
  /* And in the current era the conversion is still 69.184 s. */
  assert.equal(E.ttMinusClockSec(dOf('2026-12-16T12:00Z')), 69.184);
});

test('wiring: TT argument and polar motion on every path; panels teach it', () => {
  assert.match(app, /function astroTimeTT\(d\)\{/);
  assert.match(app, /Astronomy\.HelioVector\(bodyName,astroTimeTT\(d\)\)/);
  assert.match(app, /Astronomy\.GeoVector\('Moon',astroTimeTT\(\(ms-J2000\)\/86400000\),false\)/);
  assert.doesNotMatch(app, /astroDate/, 'UTC-Date AE path is gone');
  /* Polish19: one shared elementsAU evaluator, so the TT argument
   * exists exactly once and keplerPos/keplerAU both route to it. */
  assert.equal((app.match(/n=360\/el\.period,dTT=d\+ttMinusClockSec\(d\)\/86400/g) || []).length, 1,
    'shared elements evaluator takes TT');
  assert.match(app, /return elementsAU\(el,d\)\.multiplyScalar\(20\)/);
  assert.match(app, /function keplerAU\(el,d\)\{[\s\S]{0,400}?return elementsAU\(el,d\);/);
  assert.match(app, /function polarMotionArcsec\(d,out\)\{/);
  assert.match(app, /var pm=polarMotionArcsec\(d\),px=pm\[0\]\*AS,py=pm\[1\]\*AS/);
  assert.doesNotMatch(app, /Not modelled \(disclosed\): polar motion/,
    'polar motion is modelled now');
  assert.doesNotMatch(ephSrc, /69\.184\/86400/,
    'fixed TT-UTC in the cache conversion is gone');
  assert.match(ephSrc, /const LEAP_D=\[/);
  /* Panel teaches the wobble with its real size and periods. */
  assert.match(app, /polar motion, about 0\.36 arcsec \(11 m\) today/);
  assert.match(app, /435-day Chandler wobble/);
});
