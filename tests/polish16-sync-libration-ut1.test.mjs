/* Polish16 — synchronous-moon libration + UT1/TT time scales.
 * Polish15 left two honest limits: the 22 synchronous moons other
 * than the Moon were locked to the sub-parent meridian (sub-parent
 * longitude exactly 0, libration deleted), and UT1-UTC was not
 * modelled (sim clock taken as UT1). Auditing the second found a
 * third conflation: WGCCRE pole/W series are functions of TT/TDB,
 * so evaluating them at the UTC clock misphased every prime
 * meridian by rate x (TT-UTC) — Jupiter 0.70 deg, Phobos 0.90 deg.
 * Now: sync moons spin steadily on their tabulated WGCCRE 2015
 * W0/rate/periodic terms (w0 phase-calibrated by the measured
 * mean sub-parent-longitude offset vs cached Horizons vectors,
 * because the tabulated W0 have drifted up to 8.65 deg), Earth
 * rotation is evaluated at UT1, and pole/W/precession at TT.
 * These tests execute the production functions extracted from
 * app.js against IERS/leap-second facts and the cached JPL
 * Horizons moon vectors as oracles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const J2000 = Date.UTC(2000, 0, 1, 12);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const segA = app.slice(app.indexOf('var SPIN_POLE={'),
  app.indexOf('/* Pole (RA/Dec deg'));
const segB = app.slice(app.indexOf('var SURF_SPIN={'),
  app.indexOf('function surfAltAz'));
const segC = app.slice(app.indexOf('\nvar ECC_FALLBACK={') + 1 /* deep-local-82 skip stub */ /* polish21: data-driven table precedes moonOffsetKm */,
  app.indexOf('function addKm'));
const F = new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
  'window', 'Astronomy', 'UScale',
  segA + segB + segC +
  ';return {poleAtDeg,earthFrameEq,gmstDeg,primeMeridianDeg,surfBasis,' +
  'SURF_SPIN,ttMinusClockSec,ut1MinusClockSec,deltaTSec,taiMinusUtcSec,' +
  'moonOffsetKm};')(
  D2R, Math.cos(EPS), Math.sin(EPS), J2000, () => null,
  {}, {}, { circularOffset: (r, a, i) =>
    [r * Math.cos(a), r * Math.sin(a) * Math.sin(i),
     r * Math.sin(a) * Math.cos(i)] });
const dOf = iso => (Date.parse(iso) - J2000) / 86400000;

test('time scales: leap table, DeltaT anchors, UT1-UTC', () => {
  /* TAI-UTC exact steps. */
  assert.equal(F.taiMinusUtcSec(dOf('1972-01-01T00:00Z')), 10);
  assert.equal(F.taiMinusUtcSec(dOf('1980-01-01T00:00Z')), 19);
  assert.equal(F.taiMinusUtcSec(dOf('2000-01-01T12:00Z')), 32);
  assert.equal(F.taiMinusUtcSec(dOf('2016-12-31T12:00Z')), 36);
  assert.equal(F.taiMinusUtcSec(dOf('2017-01-01T12:00Z')), 37);
  assert.equal(F.taiMinusUtcSec(dOf('2026-12-16T12:00Z')), 37);
  /* TT-UTC = 32.184 + TAI-UTC. */
  assert.ok(Math.abs(F.ttMinusClockSec(dOf('2026-12-16T12:00Z')) - 69.184) < 1e-9);
  assert.ok(Math.abs(F.ttMinusClockSec(dOf('2000-01-01T12:00Z')) - 64.184) < 1e-9);
  /* UT1-UTC at known epochs (IERS): +0.355 s at J2000, +0.644 s
   * 1980-01-01, the 2016 leap jump -0.408 -> +0.591, and
   * -0.102 s on 2026-12-16 (Bulletin A prediction -0.1015). */
  assert.ok(Math.abs(F.ut1MinusClockSec(0) - 0.355) < 0.002);
  assert.ok(Math.abs(F.ut1MinusClockSec(dOf('1980-01-01T00:00Z')) - 0.644) < 0.01);
  assert.ok(Math.abs(F.ut1MinusClockSec(dOf('2016-12-31T12:00Z')) + 0.408) < 0.01);
  assert.ok(Math.abs(F.ut1MinusClockSec(dOf('2017-01-01T12:00Z')) - 0.591) < 0.01);
  assert.ok(Math.abs(F.ut1MinusClockSec(dOf('2026-12-16T12:00Z')) + 0.102) < 0.005);
  /* Leap-second era invariant: |UT1-UTC| < 0.9 s, sampled monthly
   * 1972-2026 — the old model (UT1 = UTC) violated the drawn
   * meridian by up to 13.5 arcsec inside this range. */
  let worst = 0;
  for (let y = 1972; y <= 2026; y++)
    for (let m = 0; m < 12; m++)
      worst = Math.max(worst,
        Math.abs(F.ut1MinusClockSec(dOf(`${y}-${String(m + 1).padStart(2, '0')}-15T00:00Z`))));
  assert.ok(worst < 0.9 && worst > 0.5, `worst |UT1-UTC| 1972-2026 = ${worst.toFixed(3)} s`);
  /* DeltaT anchors and pre-1972 polynomial continuity. */
  assert.ok(Math.abs(F.deltaTSec(0) - 63.83) < 0.01);
  assert.ok(Math.abs(F.deltaTSec(dOf('1972-01-01T00:00Z')) - 42.23) < 0.01);
  assert.ok(Math.abs(F.deltaTSec(dOf('1900-01-01T00:00Z')) + 2.79) < 0.05);
  /* Future is a disclosed prediction: no leap assumed, UT1-UTC
   * drifts negative past the old 0.9 s bound. */
  assert.ok(F.ut1MinusClockSec(dOf('2050-01-01T00:00Z')) < -0.9,
    'post-2027 UT1-UTC is extrapolated, not held at UTC');
});

test('Earth meridian is evaluated at UT1, pole/W at TT', () => {
  /* Greenwich direction at a leap-era epoch sits UT1-UTC x
   * 15.041 arcsec/s from where the UTC-as-UT1 model put it:
   * 2016-11-01 UT1-UTC = -0.33 s -> ~4.9 arcsec. */
  const d = dOf('2016-11-01T00:00Z');
  const ut1 = F.ut1MinusClockSec(d);
  const X = F.earthFrameEq(d, new Array(9)).slice(0, 3);
  const Xutc = F.earthFrameEq(d - ut1 / 86400, new Array(9)).slice(0, 3);
  const sepArcsec = Math.acos(Math.max(-1, Math.min(1, dot(X, Xutc)))) / D2R * 3600;
  assert.ok(Math.abs(sepArcsec - Math.abs(ut1) * 15.041) < 0.2,
    `Greenwich UT1 shift ${sepArcsec.toFixed(2)} arcsec for UT1-UTC ${ut1.toFixed(3)} s`);
  /* Prime-meridian TT phase: Jupiter's W at the 2026 clock is
   * rate x 69.184 s = 0.697 deg ahead of the UTC-argument value;
   * Phobos 0.904 deg. */
  const d26 = dOf('2026-12-16T12:00Z');
  const shift = id => ((F.primeMeridianDeg(id, d26)
    - (F.SURF_SPIN[id].w0 + F.SURF_SPIN[id].rate * d26) % 360) + 540) % 360 - 180;
  assert.ok(Math.abs(shift('jupiter') - 0.697) < 0.01, `Jupiter TT shift ${shift('jupiter')}`);
  assert.ok(Math.abs(shift('saturn') - 0.649) < 0.01, `Saturn TT shift ${shift('saturn')}`);
});

test('sync moons carry tabulated WGCCRE W (calibrated w0)', () => {
  /* rate = WGCCRE 2015 Table 2/3; w0 = tabulated + measured mean
   * offset (comment in app.js). Pin both so neither drifts. */
  const expect = {
    phobos: [35.18, 1128.84475928], deimos: [79.41, 285.16188899],
    io: [200.00, 203.4889538], europa: [34.53, 101.3747235],
    ganymede: [41.62, 50.3176081], callisto: [260.36, 21.5710715],
    amalthea: [236.21, 722.6314560], mimas: [342.11, 381.9945550],
    enceladus: [1.82, 262.7318996], tethys: [8.18, 190.6979085],
    dione: [356.87, 131.5349316], rhea: [232.38, 79.6900478],
    titan: [188.66, 22.5769768], iapetus: [352.50, 4.5379572],
    miranda: [31.38, -254.6906892], ariel: [157.12, -142.8356681],
    umbriel: [108.98, -86.8688923], titania: [78.64, -41.3514316],
    oberon: [7.59, -26.7394932], triton: [299.29, -61.2572637],
    proteus: [96.26, 320.7654228], charon: [124.20, 56.3625225],
  };
  assert.equal(Object.keys(expect).length, 22);
  for (const [id, [w0, rate]] of Object.entries(expect)) {
    assert.equal(F.SURF_SPIN[id].w0, w0, `${id} calibrated w0`);
    assert.equal(F.SURF_SPIN[id].rate, rate, `${id} WGCCRE rate`);
    assert.ok(F.SURF_SPIN[id].sync, `${id} names its parent`);
    /* Synchronous period from the rate (sign = retrograde system). */
    assert.ok(Math.abs(360 / Math.abs(rate)) > 0.3, `${id} period sane`);
  }
  /* Pluto/Charon stay registered: same rate, W 180 deg apart. */
  assert.equal(F.SURF_SPIN.pluto.rate, F.SURF_SPIN.charon.rate);
  assert.ok(Math.abs(F.SURF_SPIN.pluto.w0 - F.SURF_SPIN.charon.w0 - 180) < 1e-9);
  /* Periodic W terms are in the one shared function, including
   * the large nodal terms that pair with the pole series. */
  for (const frag of ['-44.85*_sinD(316.45+506.2*T)',
                      '22.25*_sinD(N7)+6.73*_sinD(2*N7)',
                      '1.143*_sinD(189.63271560+41215158.18420050*T',
                      '-13.48*_sinD(177.40-36505.5*T)',
                      '-2.73954829*_sinD(121.46893664+660.22803474*T)'])
    assert.ok(app.includes(frag), `periodic W term ${frag}`);
  /* No sync moon returns the old locked W = 0. */
  assert.doesNotMatch(app, /if\(!sp\|\|sp\.sync\)return 0/);
});

test('libration is real vs cached Horizons vectors, mean registered', () => {
  const amp = {};
  for (const id of Object.keys(F.SURF_SPIN).filter(k => F.SURF_SPIN[k].sync)) {
    const rows = JSON.parse(readFileSync(
      new URL(`../assets/data/ephemeris/${id}.json`, import.meta.url), 'utf8')).rows;
    let lons = [], lats = [];
    for (let k = 0; k < rows.length; k += 2) {
      const r = rows[k]; /* JD TDB, ICRF ecliptic, parent-centred */
      const dClock = (r[0] - 2451545) - F.ttMinusClockSec(9846) / 86400;
      const ms = J2000 + dClock * 86400000;
      let v = [-r[1], -r[2], -r[3]];
      const l = Math.hypot(...v); v = v.map(x => x / l);
      const dir = [v[0], v[1] * Math.cos(EPS) - v[2] * Math.sin(EPS),
                   v[1] * Math.sin(EPS) + v[2] * Math.cos(EPS)];
      const b = F.surfBasis(id, ms);
      lons.push(Math.atan2(dot(dir, b.Y), dot(dir, b.X)) / D2R);
      lats.push(Math.asin(Math.max(-1, Math.min(1, dot(dir, b.Z)))) / D2R);
    }
    const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
    amp[id] = [(Math.max(...lons) - Math.min(...lons)) / 2,
               (Math.max(...lats) - Math.min(...lats)) / 2, mean(lons)];
    /* Mean face registered to the parent (calibration window);
     * Iapetus mean is sampling-biased (2.3 orbits in window). */
    assert.ok(Math.abs(mean(lons)) < 0.3,
      `${id} mean sub-parent lon ${mean(lons).toFixed(2)} deg`);
    assert.ok(Math.abs(mean(lats)) < 0.05, `${id} mean sub-parent lat`);
  }
  /* Headline libration amplitudes (old lock: exactly 0). */
  const near = (id, lon, lat) => {
    assert.ok(Math.abs(amp[id][0] - lon) < 0.15, `${id} lon amp ${amp[id][0].toFixed(2)} ~ ${lon}`);
    assert.ok(Math.abs(amp[id][1] - lat) < 0.1, `${id} lat amp ${amp[id][1].toFixed(2)} ~ ${lat}`);
  };
  near('titan', 3.29, 0.35);   /* e = 0.029 -> 2e rad = 3.3 deg */
  near('iapetus', 3.31, 0.07);
  near('mimas', 2.39, 0.32);
  near('europa', 1.12, 0.01);
  near('callisto', 0.83, 0.01);
  near('tethys', 0.03, 0.81);  /* latitude libration dominates */
  near('phobos', 0.59, 0.00);
  near('triton', 0.01, 0.01);  /* near-circular: honestly ~no rock */
});

test('fallback orbit rides the mean longitude, not an arbitrary phase', () => {
  /* Outside the cached window (2035) a synchronous moon's offset
   * keeps its mean sub-parent face registered (mean longitude =
   * W rate) while the radius swings on the eccentric ellipse.
   * Polish20 took Titan/Iapetus off the polish16 circle;
   * polish21 took every remaining sync moon off it too — Rhea
   * (e ~ 0.0009, pinned on the circle in polish20) now rides
   * its Kepler ellipse: radius inside the real
   * 526,770-527,697 km swing, sub-parent longitude rocking by
   * ~+-0.1 deg instead of pinned to exactly 0. Full per-moon
   * oracle audit in polish21. */
  const ms = Date.UTC(2035, 5, 1);
  const mr = { mn: { n: 'Rhea', dist: 527108, per: 4.518 }, phase: 1.23 };
  const off = F.moonOffsetKm(mr, ms);
  const rOff = Math.hypot(...off);
  assert.ok(rOff > 526700 && rOff < 527800,
    `fallback radius in eccentric swing (${Math.round(rOff)} km)`);
  const b = F.surfBasis('rhea', ms);
  /* app -> equatorial parent direction from the moon */
  const v = off.map(x => -x / rOff);
  const dir = [v[0], (-v[2]) * Math.cos(EPS) - v[1] * Math.sin(EPS),
               (-v[2]) * Math.sin(EPS) + v[1] * Math.cos(EPS)];
  const lon = Math.atan2(dot(dir, b.Y), dot(dir, b.X)) / D2R;
  const lat = Math.asin(Math.max(-1, Math.min(1, dot(dir, b.Z)))) / D2R;
  assert.ok(Math.abs(lon) < 0.3 && Math.abs(lat) < 0.3,
    `fallback sub-parent point near mean meridian (${lon}, ${lat})`);
  const off2 = F.moonOffsetKm(mr, ms + 4.518 / 2 * 86400000);
  const sep = Math.acos(Math.max(-1, Math.min(1,
    dot(off, off2) / (rOff * Math.hypot(...off2))))) / D2R;
  assert.ok(Math.abs(sep - 180) < 2, `half-period fallback separation ${sep.toFixed(1)} deg`);
  /* Polish19: Nereid's fallback is its eccentric Kepler orbit —
   * radius inside the real 1.40M-9.63M km swing, not pinned to the
   * 5,513,400 km catalogue distance (full oracle test in polish19). */
  const nr = { mn: { n: 'Nereid', dist: 5513400, per: 360.14 }, phase: 0.5 };
  const nrR = Math.hypot(...F.moonOffsetKm(nr, ms));
  assert.ok(nrR > 1.39e6 && nrR < 9.64e6, `nereid fallback radius ${nrR}`);
  /* Polish20: Titan's fallback radius is inside its real
   * 1.187M-1.258M km swing, not the catalogue distance. */
  const tr = { mn: { n: 'Titan', dist: 1221870, per: 15.945 }, phase: 0.5 };
  const trR = Math.hypot(...F.moonOffsetKm(tr, ms));
  assert.ok(trR > 1.18e6 && trR < 1.26e6, `titan fallback radius ${trR}`);
  assert.doesNotMatch(app, /circularOffset\(mr\.mn\.dist,angle,Math\.asin\(\.18\)\)[^}]*sync/,
    'arbitrary-phase fallback no longer serves sync moons');
});

test('one evaluator wired into every view; panels teach it', () => {
  assert.doesNotMatch(app, /_spinX\.copy\(mr\.mesh\.position\)/,
    'observatory sub-parent lock is gone');
  assert.doesNotMatch(app, /var upar=surfBodyDir\(id,sp\.sync,ms\)/,
    'canonical sub-parent lock is gone');
  assert.match(app, /spinBasisQuat\(poleAtDeg\(_mid2,d,null,ttSec\),mr\.spinQuat\)/);
  assert.match(app, /primeMeridianDeg\(_mid2,d,ttSec\)\*D2R/);
  assert.match(app, /gmstDeg\(d\+ut1MinusClockSec\(d\)\/86400\)/,
    'GAST evaluated at UT1');
  assert.match(app, /var dTT=d\+ttMinusClockSec\(d\)\/86400/,
    'W evaluated at TT');
  assert.match(app, /libration rocks that face by ±3\.3° in longitude/,
    'Titan panel teaches libration');
  assert.match(app, /drawn rotation also follows UT1/,
    'Earth panel teaches UT1');
  assert.match(app, /Synchronous — same face to '\+parent\.el\.name\+' on average; libration rocks it/);
  /* Per-frame path allocates nothing new: exact-d caches. */
  assert.match(app, /if\(d===_ttCacheD\)return _ttCacheV/);
  assert.match(app, /if\(d===_ut1CacheD\)return _ut1CacheV/);
});
