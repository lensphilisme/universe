/*
 * Ephemeris validation vs independent published values (phase 3, workstream D).
 *
 * What the app actually uses (app.js / universe.html):
 *   - 8 planets + Moon phase/eclipses/seasons: vendored Astronomy Engine
 *     2.1.19 (lib/astronomy.browser.min.js, VSOP87 truncated series,
 *     design accuracy +/-1 arcminute vs NOVAS; cosinekitty/astronomy).
 *     HelioVector/GeoVector return J2000 equatorial (EQJ) AU; app.js
 *     rotates EQJ -> ecliptic by mean obliquity 23.439281 deg, then maps
 *     to scene axes (x, z_ecl, -y_ecl). These tests reproduce that exact
 *     rotation so a sign/axis error in the convention would be caught
 *     against the published longitudes below.
 *   - 23 moons: cached NASA/JPL Horizons state vectors
 *     (assets/data/ephemeris/*.json, hourly, JD 2461335.5-2461515.5 TDB =
 *     2026-10-22..2027-04-20 UTC) interpolated by universe-ephemeris.js
 *     (cubic Hermite on position+velocity, UTC->TDB via the leap table,
 *     +69.184 s in the cache window; polish17).
 *
 * Independent references (not derived from the code under test):
 *   [1] NASA APOD 2025-01-04 / timeanddate perihelion-aphelion table:
 *       perihelion 2025-01-04 13:28 UTC, 147,103,686 km (0.98333 AU);
 *       aphelion   2025-07-03 ~19:55-20:12 UTC (sources differ by
 *       Earth-centre vs Earth-Moon-barycentre definition),
 *       152,087,738 km (1.01664 AU).
 *   [2] Published 2025 almanac values (timeanddate / Sky at Night /
 *       AstroAlgos calendars, cross-checked): full moon 2025-01-13
 *       22:27 UTC at 381,406 km; new moon 2025-01-29 12:36 UTC;
 *       full moon 2025-03-14 06:55 UTC (total lunar eclipse);
 *       equinoxes/solstices 2025: Mar 20 09:01, Jun 21 02:42,
 *       Sep 22 18:19, Dec 21 15:03 UTC.
 *   [3] Mars opposition 2025-01-16 (NASA opposition table via
 *       spaceandtelescope/SEDS): closest approach 2025-01-12 at
 *       0.64228 AU; distance at opposition ~0.644 AU.
 *   [4] JPL approximate Keplerian elements, Table 1 (Standish 1992,
 *       "Keplerian Elements for Approximate Positions of the Major
 *       Planets", valid 1800-2050; reproduced in many textbooks).
 *       Table 1 alone (without the Table 2 longitude correction terms
 *       for Jupiter-Pluto) is good to a few arcminutes for the inner
 *       planets and up to ~10 arcminutes for Saturn, so tolerances
 *       below are set from that published accuracy, not fitted tight.
 *       Note: the Earth row is the Earth-Moon barycentre, while
 *       HelioVector('Earth') is Earth centre (~4,700 km offset).
 *   [5] Published moon semimajor axes (NASA planetary fact sheets /
 *       JPL satellite pages): Io 421,700 km, Europa 671,034 km,
 *       Ganymede 1,070,412 km, Callisto 1,882,709 km,
 *       Titan 1,221,870 km, Phobos 9,376 km, Triton 354,759 km,
 *       Charon 19,596 km Pluto-Charon separation (the cached vectors,
 *       centre code 999, are Pluto-relative in effect: mean radius
 *       matches the separation, not the ~17,470 km barycentric radius).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const AU_KM = 149597870.7;
const DEG = Math.PI / 180;

// Load the vendored browser build exactly as shipped. It attaches to the
// global object; runInThisContext keeps the same Date realm (a vm sandbox
// realm makes the library reject Date objects).
globalThis.window = globalThis;
globalThis.self = globalThis;
vm.runInThisContext(
  fs.readFileSync(path.join(ROOT, 'lib/astronomy.browser.min.js'), 'utf8'),
  { filename: 'astronomy.browser.min.js' });
const A = globalThis.Astronomy;
assert.ok(A && typeof A.HelioVector === 'function', 'Astronomy Engine loaded');

// Same EQJ -> ecliptic rotation app.js applies (mean obliquity J2000).
const EPS = 23.439281 * DEG, CEPS = Math.cos(EPS), SEPS = Math.sin(EPS);
function ecliptic(v) {
  const y = v.y * CEPS + v.z * SEPS;
  const z = -v.y * SEPS + v.z * CEPS;
  const r = Math.hypot(v.x, y, z);
  return {
    x: v.x, y, z, r,
    lon: ((Math.atan2(y, v.x) / DEG) % 360 + 360) % 360,
    lat: Math.asin(z / r) / DEG,
  };
}
const helioEcl = (body, iso) => ecliptic(A.HelioVector(body, new Date(iso)));
const geoEcl = (body, iso) => ecliptic(A.GeoVector(body, new Date(iso), false));
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);
const angDiffDeg = (a, b) => ((a - b + 540) % 360) - 180;

// Scan a window for the extremum of heliocentric distance (event finder
// independent of the library's own apsis search).
function scanApsis(body, centreIso, halfWindowHours, wantMin) {
  const centre = Date.parse(centreIso);
  let best = null;
  for (let h = -halfWindowHours; h <= halfWindowHours; h += 0.25) {
    const t = new Date(centre + h * 3600e3);
    const r = A.HelioDistance(body, t);
    if (!best || (wantMin ? r < best.r : r > best.r)) best = { t, r };
  }
  return best;
}

test('Earth perihelion 2025: date and distance match published [1]', () => {
  const p = scanApsis('Earth', '2025-01-04T13:28:00Z', 72, true);
  // Published instant to the minute; scan resolution is 15 min and the
  // distance curve is flat at the extremum, so allow +/-2 h.
  near(p.t.getTime(), Date.parse('2025-01-04T13:28:00Z'), 2 * 3600e3,
    'perihelion instant');
  near(p.r * AU_KM, 147103686, 20000, 'perihelion distance km');
  near(p.r, 0.98333, 0.0002, 'perihelion distance AU');
});

test('Earth aphelion 2025: distance matches published, date within source spread [1]', () => {
  const p = scanApsis('Earth', '2025-07-03T20:00:00Z', 72, false);
  // Sources print 19:55-20:12 UTC depending on Earth-centre vs EMB
  // definition; allow +/-1 h around 20:00 rather than pretending the
  // published instant is unique. Distance is unambiguous.
  near(p.t.getTime(), Date.parse('2025-07-03T20:00:00Z'), 3600e3,
    'aphelion instant');
  near(p.r * AU_KM, 152087738, 20000, 'aphelion distance km');
  near(p.r, 1.01664, 0.0002, 'aphelion distance AU');
});

test('Earth perihelion 2026: Jan 3, ~147.10M km [1]', () => {
  const p = scanApsis('Earth', '2026-01-03T17:16:00Z', 72, true);
  near(p.t.getTime(), Date.parse('2026-01-03T17:16:00Z'), 2 * 3600e3,
    '2026 perihelion instant');
  near(p.r, 0.98330, 0.0002, '2026 perihelion AU');
});

test('2025 equinoxes and solstices match published UTC minutes [2]', () => {
  const s = A.Seasons(2025);
  const expected = {
    mar_equinox: '2025-03-20T09:01:00Z',
    jun_solstice: '2025-06-21T02:42:00Z',
    sep_equinox: '2025-09-22T18:19:00Z',
    dec_solstice: '2025-12-21T15:03:00Z',
  };
  for (const [key, iso] of Object.entries(expected)) {
    near(s[key].date.getTime(), Date.parse(iso), 5 * 60e3, key);
  }
  // Cross-check with geometry: at the March equinox the Sun's apparent
  // ecliptic longitude of date is 0 by definition (90 at June solstice).
  near(Math.abs(angDiffDeg(A.SunPosition(s.mar_equinox.date).elon, 0)),
    0, 0.01, 'Sun apparent longitude at equinox');
  near(Math.abs(angDiffDeg(A.SunPosition(s.jun_solstice.date).elon, 90)),
    0, 0.01, 'Sun apparent longitude at solstice');
  // Frame note: app.js renders in J2000 ecliptic axes, so the same Sun
  // vector reads ~0.35 deg less longitude in 2025 (25 yr of precession
  // at ~50 arcsec/yr). Internally consistent, but scene longitudes are
  // J2000, not of-date -- pinned here so the offset is never a surprise.
  const sunJ2000 = geoEcl('Sun', s.mar_equinox.date.toISOString());
  near(angDiffDeg(sunJ2000.lon, 0), -0.347, 0.02,
    'Sun J2000 longitude at 2025 equinox (precession offset)');
});

test('Moon phases 2025: full/new instants and full-moon distance [2]', () => {
  // MoonPhase returns Sun-Moon ecliptic longitude difference: 0=new, 180=full.
  near(Math.abs(angDiffDeg(A.MoonPhase(new Date('2025-01-13T22:27:00Z')), 180)),
    0, 0.1, 'phase angle at published full moon');
  near(Math.abs(angDiffDeg(A.MoonPhase(new Date('2025-01-29T12:36:00Z')), 0)),
    0, 0.1, 'phase angle at published new moon');
  near(Math.abs(angDiffDeg(A.MoonPhase(new Date('2025-03-14T06:55:00Z')), 180)),
    0, 0.1, 'phase angle at eclipse full moon');
  // Library event search lands within minutes of the published instants.
  const full = A.SearchMoonPhase(180, new Date('2025-01-01T00:00:00Z'), 40);
  near(full.date.getTime(), Date.parse('2025-01-13T22:27:00Z'), 10 * 60e3,
    'searched full moon');
  const newMoon = A.SearchMoonPhase(0, new Date('2025-01-14T00:00:00Z'), 40);
  near(newMoon.date.getTime(), Date.parse('2025-01-29T12:36:00Z'), 10 * 60e3,
    'searched new moon');
  // Geocentric Moon distance at that full moon: published 381,406 km.
  const moon = geoEcl('Moon', '2025-01-13T22:27:00Z');
  near(moon.r * AU_KM, 381406, 2000, 'Moon distance km');
});

test('March 2025 eclipses: total lunar Mar 14, partial solar Mar 29 [2]', () => {
  const lunar = A.SearchLunarEclipse(new Date('2025-03-01T00:00:00Z'));
  assert.equal(lunar.kind, 'total');
  near(lunar.peak.date.getTime(), Date.parse('2025-03-14T06:59:00Z'),
    30 * 60e3, 'lunar eclipse peak');
  const solar = A.SearchGlobalSolarEclipse(new Date('2025-03-01T00:00:00Z'));
  assert.equal(solar.kind, 'partial');
  near(solar.peak.date.getTime(), Date.parse('2025-03-29T10:48:00Z'),
    30 * 60e3, 'solar eclipse peak');
});

test('Mars opposition 2025-01-16 and closest approach 0.64228 AU [3]', () => {
  // Opposition = geocentric ecliptic longitude of Mars 180 deg from Sun.
  // Hourly scan of January 2025 through the app's GeoVector path.
  let best = null, closest = null;
  for (let h = 0; h < 31 * 24; h++) {
    const t = new Date(Date.UTC(2025, 0, 1) + h * 3600e3);
    const mars = ecliptic(A.GeoVector('Mars', t, false));
    const sun = ecliptic(A.GeoVector('Sun', t, false));
    const err = Math.abs(Math.abs(angDiffDeg(mars.lon, sun.lon)) - 180);
    if (!best || err < best.err) best = { t, err, dist: mars.r };
    if (!closest || mars.r < closest.dist) closest = { t, dist: mars.r };
  }
  near(best.t.getTime(), Date.parse('2025-01-16T02:00:00Z'), 12 * 3600e3,
    'opposition instant');
  near(best.dist, 0.644, 0.005, 'Mars distance at opposition AU');
  near(closest.t.getTime(), Date.parse('2025-01-12T12:00:00Z'), 36 * 3600e3,
    'closest approach date');
  near(closest.dist, 0.64228, 0.002, 'closest approach AU');
});

/* --- JPL Table 1 approximate elements [4] ---
 * [a(AU), e, I(deg), L(deg), longitude of perihelion(deg),
 *  longitude of ascending node(deg), then rates per Julian century] */
const JPL_TABLE1 = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593,
    0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255,
    0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0,
    0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  Mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
    0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
    -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
    -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  Uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503,
    -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  Neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574,
    0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
};

function jplElementsPosition(name, date) {
  const el = JPL_TABLE1[name];
  const T = (date.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525;
  const a = el[0] + el[6] * T;
  const e = el[1] + el[7] * T;
  const I = (el[2] + el[8] * T) * DEG;
  const L = el[3] + el[9] * T;
  const peri = el[4] + el[10] * T;
  const node = (el[5] + el[11] * T) * DEG;
  const w = (peri - el[5] - el[11] * T) * DEG; // argument of perihelion
  const M = ((L - peri) % 360) * DEG;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 50; i++) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w);
  const co = Math.cos(node), so = Math.sin(node);
  const ci = Math.cos(I), si = Math.sin(I);
  const x = (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp;
  const y = (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp;
  const z = (sw * si) * xp + (cw * si) * yp;
  const r = Math.hypot(x, y, z);
  return {
    r,
    lon: ((Math.atan2(y, x) / DEG) % 360 + 360) % 360,
    lat: Math.asin(z / r) / DEG,
  };
}

// Longitude tolerance (arcminutes) from Table 1's published accuracy
// without Table 2 corrections; distance tolerance in AU likewise.
const LON_TOL_ARCMIN = {
  Mercury: 2, Venus: 2, Earth: 2, Mars: 2,
  Jupiter: 10, Saturn: 15, Uranus: 10, Neptune: 10,
};
const R_TOL_AU = {
  Mercury: 0.001, Venus: 0.001, Earth: 0.001, Mars: 0.001,
  Jupiter: 0.02, Saturn: 0.02, Uranus: 0.02, Neptune: 0.02,
};

for (const iso of ['2000-01-01T12:00:00Z', '2025-01-01T00:00:00Z',
                   '2026-12-06T12:00:00Z']) {
  test(`heliocentric longitudes vs JPL Table 1 elements at ${iso} [4]`, () => {
    for (const name of Object.keys(JPL_TABLE1)) {
      const vsop = helioEcl(name, iso);
      const jpl = jplElementsPosition(name, new Date(iso));
      const dLonArcmin = Math.abs(angDiffDeg(vsop.lon, jpl.lon)) * 60;
      assert.ok(dLonArcmin <= LON_TOL_ARCMIN[name],
        `${name} longitude off by ${dLonArcmin.toFixed(1)} arcmin ` +
        `(VSOP ${vsop.lon.toFixed(3)} vs JPL elements ${jpl.lon.toFixed(3)})`);
      near(vsop.r, jpl.r, R_TOL_AU[name], `${name} heliocentric distance AU`);
      near(vsop.lat, jpl.lat, 0.05, `${name} ecliptic latitude deg`);
    }
  });
}

test('planet heliocentric distances stay inside published perihelion-aphelion bounds', () => {
  // a(1-e) .. a(1+e) from Table 1 [4], sampled monthly through 2025-2026.
  for (const [name, el] of Object.entries(JPL_TABLE1)) {
    const lo = el[0] * (1 - el[1]) * 0.99, hi = el[0] * (1 + el[1]) * 1.01;
    for (let m = 0; m < 24; m++) {
      const r = A.HelioDistance(name, new Date(Date.UTC(2025, m, 15)));
      assert.ok(r >= lo && r <= hi, `${name} r=${r} outside [${lo}, ${hi}]`);
    }
  }
});

/* --- Cached Horizons moon vectors + universe-ephemeris.js --- */

const EPH_DIR = path.join(ROOT, 'assets/data/ephemeris');
const manifest = JSON.parse(
  fs.readFileSync(path.join(EPH_DIR, 'manifest.json'), 'utf8'));

test('moon ephemeris files: Horizons provenance, hourly monotonic rows', () => {
  const keys = Object.keys(manifest);
  assert.equal(keys.length, 23);
  for (const key of keys) {
    const d = JSON.parse(fs.readFileSync(path.join(EPH_DIR, manifest[key].file), 'utf8'));
    assert.equal(d.source, 'NASA/JPL Horizons', key);
    assert.equal(d.frame, 'ICRF ecliptic', key);
    assert.equal(d.timeScale, 'TDB', key);
    assert.equal(d.rows.length, manifest[key].samples, key);
    assert.equal(d.rows[0][0], manifest[key].startJD, key);
    assert.equal(d.rows[d.rows.length - 1][0], manifest[key].endJD, key);
    for (let i = 1; i < d.rows.length; i++) {
      const step = d.rows[i][0] - d.rows[i - 1][0];
      assert.ok(Math.abs(step - 1 / 24) < 1e-6, `${key} row ${i} step ${step} d`);
    }
    for (const row of d.rows) {
      assert.ok(row.every(Number.isFinite), `${key} non-finite row`);
      assert.ok(Math.hypot(row[1], row[2], row[3]) > 0, `${key} zero radius`);
    }
  }
});

test('moon orbital radii match published semimajor axes [5]', () => {
  const published = {
    io: 421700, europa: 671034, ganymede: 1070412, callisto: 1882709,
    titan: 1221870, phobos: 9376, triton: 354759,
  };
  for (const [key, aKm] of Object.entries(published)) {
    const d = JSON.parse(fs.readFileSync(path.join(EPH_DIR, key + '.json'), 'utf8'));
    const radii = d.rows.map((r) => Math.hypot(r[1], r[2], r[3]));
    const mean = radii.reduce((s, v) => s + v, 0) / radii.length;
    // Mean radius over full orbits ~ a(1+e^2/2); 0.5% covers eccentricity.
    near(mean, aKm, aKm * 0.005, `${key} mean orbital radius km`);
  }
  // Charon: mean radius matches the published Pluto-Charon separation,
  // confirming the vectors are Pluto-relative as app.js assumes when it
  // offsets them from the Pluto mesh.
  const charon = JSON.parse(fs.readFileSync(path.join(EPH_DIR, 'charon.json'), 'utf8'));
  const cr = charon.rows.map((r) => Math.hypot(r[1], r[2], r[3]));
  const cMean = cr.reduce((s, v) => s + v, 0) / cr.length;
  near(cMean, 19596, 100, 'charon mean orbital radius km');
});

test('universe-ephemeris.js: Hermite interpolation, axes, coverage window', async () => {
  // Stub fetch to serve the repo files, then evaluate the shipped module.
  const realFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async (url) => {
    fetchCalls++;
    const file = path.join(ROOT, String(url));
    try {
      const text = fs.readFileSync(file, 'utf8');
      return { ok: true, json: async () => JSON.parse(text) };
    } catch {
      return { ok: false, json: async () => ({}) };
    }
  };
  try {
    vm.runInThisContext(
      fs.readFileSync(path.join(ROOT, 'universe-ephemeris.js'), 'utf8'),
      { filename: 'universe-ephemeris.js' });
  } finally {
    // Batch 4: evaluating the module fetches nothing; restore after load below.
  }
  const Eph = globalThis.UniverseEphemeris;
  assert.ok(Eph && typeof Eph.get === 'function');
  assert.equal(fetchCalls, 0, 'no ephemeris/SPICE fetch at script-eval');
  assert.equal(Eph.started(), false, 'not started before start()');
  assert.equal(Eph.get('io', Date.UTC(2026, 11, 6, 12)), null,
    'calculated-ephemeris fallback (null) before start');
  const loading = Eph.start();
  assert.equal(Eph.started(), true);
  assert.ok(fetchCalls > 0, 'start() begins fetching');
  const deadline = Date.now() + 10000;
  while (Eph.loaded() < 23 && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 10));
  }
  const report = await loading;
  globalThis.fetch = realFetch;
  assert.equal(Eph.loaded(), 23, 'all moon vector files loaded');
  assert.equal(Eph.voyagerLoaded(), 2, 'Voyager cache is counted independently');
  assert.equal(Eph.spiceLoaded(), 10, 'all SPICE bodies loaded');
  assert.deepEqual(
    { started: report.started, settled: report.settled,
      legacyBodies: report.legacyBodies, voyagerBodies: report.voyagerBodies,
      spiceBodies: report.spiceBodies, source: report.source },
    { started: true, settled: true, legacyBodies: 23, voyagerBodies: 2,
      spiceBodies: 10, source: 'SPICE' },
    'report() reflects the fully loaded caches');

  const io = JSON.parse(fs.readFileSync(path.join(EPH_DIR, 'io.json'), 'utf8'));
  // Module maps UTC ms -> JD(TDB) with TT-UTC (69.184 s in this
  // window, leap-table exact since polish17); invert to hit a row node.
  const msAtJD = (jd) => (jd - 2440587.5) * 86400000 - 69184;
  const row = io.rows[1000];
  const atNode = Eph.get('io', msAtJD(row[0]));
  assert.ok(atNode, 'io position at node');
  // Scene axes are [x, z_ecl, -y_ecl] (app.js convention), units km.
  near(atNode[0], row[1], 1e-6, 'io x at node');
  near(atNode[1], row[3], 1e-6, 'io scene-y = ecliptic z at node');
  near(atNode[2], -row[2], 1e-6, 'io scene-z = -ecliptic y at node');

  // Midpoint of an hourly interval: radius stays physical and the
  // interpolant is continuous (no jump across the midpoint).
  const midJD = (io.rows[1000][0] + io.rows[1001][0]) / 2;
  const mid = Eph.get('io', msAtJD(midJD));
  const rMid = Math.hypot(...mid);
  assert.ok(rMid > 410000 && rMid < 435000, `io midpoint radius ${rMid}`);
  const before = Eph.get('io', msAtJD(midJD) - 1000);
  const after = Eph.get('io', msAtJD(midJD) + 1000);
  const jump = Math.hypot(after[0] - before[0], after[1] - before[1],
    after[2] - before[2]);
  // Io moves ~17.3 km/s, so 2 s of travel is ~35 km; continuity means
  // the step is that travel, not a discontinuity on top of it.
  assert.ok(jump > 25 && jump < 45, `io 2s step ${jump} km`);

  // Finite-difference velocity at a node matches the Horizons velocity
  // (rotated into scene axes) to Hermite accuracy.
  const dtS = 60;
  const p1 = Eph.get('io', msAtJD(row[0]) - dtS * 1000);
  const p2 = Eph.get('io', msAtJD(row[0]) + dtS * 1000);
  const vFd = p2.map((v, i) => (v - p1[i]) / (2 * dtS));
  near(vFd[0], row[4], 0.05, 'io vx finite difference');
  near(vFd[1], row[6], 0.05, 'io scene vy finite difference');
  near(vFd[2], -row[5], 0.05, 'io scene vz finite difference');

  // Coverage is a hard window (2026-10-22..2027-04-20): outside it the
  // module returns null and app.js falls back to circular moon orbits.
  assert.equal(Eph.get('io', Date.UTC(2025, 0, 1)), null);
  assert.equal(Eph.get('io', Date.UTC(2028, 0, 1)), null);
  assert.equal(Eph.get('not-a-moon', msAtJD(row[0])), null);
  assert.ok(Eph.get('titan', Date.UTC(2026, 11, 6, 12)), 'titan inside window');
});
