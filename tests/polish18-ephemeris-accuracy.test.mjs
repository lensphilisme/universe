/* Polish18 — ephemeris accuracy audit vs Horizons/SPICE, all bodies.
 * Measured before the fix (2026-12-16 unless noted):
 *  - Eris drawn at 66.3 AU, 116 deg from its SBDB position (95.4 AU);
 *    Haumea 34.7 vs 49.7 AU, Makemake 47.7 vs 52.7 AU, Ceres 7.7 deg
 *    off, Halley 5.7 AU inbound instead of 34.9 AU outbound — the
 *    dwarf/Halley mean longitudes were simply wrong.
 *  - keplerPos (drawn) skipped the SPICE cache keplerAU (physics)
 *    uses: Neptune drawn 334,000 km from its physics position,
 *    Uranus 86,000, Saturn 70,000, Pluto 1.68M km; ecliptic z was
 *    flattened by 0.999.
 *  - SPICE targets 4-9 are system barycentres, moon vectors are
 *    planet-centre-relative: Pluto sat 2,127 km / 24.2 m/s from its
 *    centre, Saturn up to 305 km, Jupiter 216, Neptune 76, Uranus 44.
 *  - Hourly cubic Hermite between Horizons moon nodes: leave-one-out
 *    580 km Amalthea, 188 km Phobos (2 h span; ~36/12 km at 1 h).
 *  - Planet elements fallback (rounded, no rates) 79k-2.5M km from
 *    SPICE; Voyager fallback direction 2.7/5.6 deg off its own
 *    Horizons cache (8-14 AU outside the cache window).
 * These tests execute the production functions and the real
 * universe-ephemeris.js against the cached Horizons/SPICE vectors
 * and the SBDB element sets as oracles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const ephSrc = fs.readFileSync(path.join(ROOT, 'universe-ephemeris.js'), 'utf8');
const Astronomy = createRequire(import.meta.url)('../lib/astronomy.browser.min.js');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const J2000 = Date.UTC(2000, 0, 1, 12), AU_KM = 149597870.7;
const dOf = iso => (Date.parse(iso) - J2000) / 86400000;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function grab(name) {
  const i = app.indexOf('\nvar ' + name + '=['); /* deep-local-73: skip @world stub var DWARFS=[] in marker comment */
  return eval(app.slice(i + 5 + name.length + 1, app.indexOf('];', i) + 1));
}
const PLANETS = (() => { let p = grab('PLANETS'); const i = app.indexOf('\nPLANETS=[');
  if (i >= 0) { let PLANETS = p; eval(app.slice(i + 1, app.indexOf('}]);', i) + 4)); p = PLANETS; }
  return p; })(), DWARFS = grab('DWARFS'), CRAFT = grab('CRAFT'); /* deep-local-82 PLANETS rest concat */
const HALLEY = eval('(' + app.slice(app.indexOf('var HALLEY=') + 11,
  app.indexOf(';', app.indexOf('var HALLEY='))) + ')');

/* Independent two-body propagation, scene axes (x, z_ecl, -y_ecl) AU. */
function elemFromM(a, e, I, om, w, Mdeg) {
  let M = ((Mdeg % 360) + 360) % 360 * D2R, E = M;
  for (let i = 0; i < 80; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w * D2R), sw = Math.sin(w * D2R);
  const co = Math.cos(om * D2R), so = Math.sin(om * D2R);
  const ci = Math.cos(I * D2R), si = Math.sin(I * D2R);
  const x = (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp;
  const y = (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp;
  const z = (sw * si) * xp + (cw * si) * yp;
  return [x, z, -y];
}
const elemScene = (el, dTT) => elemFromM(el.a, el.e, el.I, el.om,
  el.lp - el.om, el.L - el.lp + 360 / el.period * dTT);

/* Real ephemeris module, fetch stubbed to the repo caches. */
const sandbox = { window: {}, console, setTimeout, MessageChannel,
  fetch: async url => {
    try {
      const text = fs.readFileSync(path.join(ROOT, String(url)), 'utf8');
      return { ok: true, json: async () => JSON.parse(text) };
    } catch { return { ok: false, json: async () => ({}) }; }
  } };
vm.createContext(sandbox);
vm.runInContext(ephSrc, sandbox, { filename: 'universe-ephemeris.js' });
const E = sandbox.window.UniverseEphemeris;
await E.start();
assert.equal(E.spiceLoaded(), 10);
assert.equal(E.loaded(), 23);

class V3 {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  toArray() { return [this.x, this.y, this.z]; }
}
const segA = app.slice(app.indexOf('var SPIN_POLE={'),
  app.indexOf('/* Pole (RA/Dec deg'));
const segK = app.slice(app.indexOf('var ASTRO_BODY={'),
  app.indexOf('function fmtKm'));
function buildF(window, astro) {
  return new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'Astronomy', 'THREE',
    'window', 'UScale', 'dispDist', 'AU_KM',
    segA + segK + ';return {keplerAU,keplerPos,ttMinusClockSec};')(
    D2R, Math.cos(EPS), Math.sin(EPS), J2000, astro, { Vector3: V3 },
    window, { AU_KM }, a => a * 20, AU_KM);
}
const F = buildF({ UniverseEphemeris: E }, Astronomy);
const Fbare = buildF({}, undefined); /* no cache, no AE: elements only */

/* SBDB osculating elements, epoch JD 2461200.5 TDB (2026-06-08). */
const SBDB = {
  ceres: { a: 2.76555260, e: 0.07969230, I: 10.58802780, om: 80.248626820432, w: 73.294214530216, M: 274.41934637613 },
  haumea: { a: 43.06029024, e: 0.19444301, I: 28.20847393, om: 121.78605613294, w: 240.69054725087, M: 223.21041188123 },
  makemake: { a: 45.57093317, e: 0.15888900, I: 29.02785604, om: 79.294833820941, w: 297.09227333972, M: 169.93799620482 },
  eris: { a: 67.93394688, e: 0.43823853, I: 43.92582795, om: 36.004770444172, w: 150.79492358403, M: 211.77443427501 },
};
const EPOCH_D = 2461200.5 - 2451545.0; /* TT days since J2000 */

test('dwarf elements reproduce the SBDB epoch state; radii are the real ones', () => {
  for (const [id, s] of Object.entries(SBDB)) {
    const el = DWARFS.find(x => x.id === id);
    const got = F.keplerAU(el, EPOCH_D - 69.184 / 86400).toArray();
    const want = elemFromM(s.a, s.e, s.I, s.om, s.w, s.M);
    assert.ok(dist(got, want) < 1e-5,
      `${id} at SBDB epoch off by ${dist(got, want)} AU`);
  }
  /* Heliocentric distance 2026-12-16: Eris near aphelion, not 66 AU. */
  const d = dOf('2026-12-16T12:00:00Z');
  const r = id => Math.hypot(...F.keplerAU(DWARFS.find(x => x.id === id), d).toArray());
  assert.ok(Math.abs(r('eris') - 95.44) < 0.05, `eris r ${r('eris')}`);
  assert.ok(Math.abs(r('haumea') - 49.73) < 0.05, `haumea r ${r('haumea')}`);
  assert.ok(Math.abs(r('makemake') - 52.74) < 0.05, `makemake r ${r('makemake')}`);
  assert.ok(Math.abs(r('ceres') - 2.619) < 0.01, `ceres r ${r('ceres')}`);
});

test('Halley is outbound past aphelion, matching the 2026 ephemeris', () => {
  const d = dOf('2026-12-16T00:00:00Z');
  const hp = F.keplerAU(HALLEY, d).toArray();
  const r = Math.hypot(...hp);
  /* Reference ephemeris 2026-12-16: r 34.997 AU, geocentric
   * RA 08h18m04s (124.518 deg), Dec +02 31 19 (2.522 deg), delta
   * 34.290 AU. Two-body SBDB propagation: r 34.92, RA 124.50,
   * Dec 2.49 — perturbations account for the rest. */
  assert.ok(Math.abs(r - 34.997) < 0.15, `halley r ${r}`);
  const ep = F.keplerAU(PLANETS.find(x => x.id === 'earth'), d).toArray();
  const geo = hp.map((v, i) => v - ep[i]);
  const ecl = [geo[0], -geo[2], geo[1]];
  const eq = [ecl[0],
    ecl[1] * Math.cos(EPS) - ecl[2] * Math.sin(EPS),
    ecl[1] * Math.sin(EPS) + ecl[2] * Math.cos(EPS)];
  let ra = Math.atan2(eq[1], eq[0]) / D2R; if (ra < 0) ra += 360;
  const dec = Math.asin(eq[2] / Math.hypot(...eq)) / D2R;
  assert.ok(Math.abs(ra - 124.518) < 0.05, `halley RA ${ra}`);
  assert.ok(Math.abs(dec - 2.522) < 0.05, `halley Dec ${dec}`);
  assert.ok(Math.abs(Math.hypot(...geo) - 34.290) < 0.15, 'halley delta');
  /* Perihelion: at Tp the radius is q. */
  const dTp = 2446467.39532 - 2451545.0 - 69.184 / 86400;
  assert.ok(Math.abs(Math.hypot(...F.keplerAU(HALLEY, dTp).toArray())
    - 0.58597811) < 1e-4, 'halley perihelion distance');
});

test('drawn position is the physics position (SPICE first, no z flattening)', () => {
  const d = dOf('2026-12-16T12:00:00Z'), ms = J2000 + d * 86400000;
  for (const el of [...PLANETS, DWARFS.find(x => x.id === 'pluto')]) {
    const pos = F.keplerPos(el, d).toArray();
    const au = F.keplerAU(el, d).toArray();
    assert.ok(dist(pos, au.map(v => v * 20)) < 1e-9,
      `${el.id} drawn != 20x physics`);
    const sp = E.get('spice-' + el.id, ms);
    assert.ok(dist(pos, sp.map(v => v / AU_KM * 20)) < 1e-9,
      `${el.id} drawn != SPICE centre`);
  }
  /* Elements-only body: y (ecliptic z) is not scaled by 0.999. */
  const el = { a: 2, e: 0.1, I: 30, L: 40, lp: 80, om: 10, period: 1032 };
  const pos = Fbare.keplerPos(el, d).toArray();
  const au = Fbare.keplerAU(el, d).toArray();
  assert.ok(dist(pos, au.map(v => v * 20)) < 1e-12, 'no axis flattening');
});

test('elements fallback with Standish rates is far closer to SPICE', () => {
  const d = dOf('2026-12-16T12:00:00Z'), ms = J2000 + d * 86400000;
  /* Before: Mercury 79k, Venus 25k, Earth 28k, Mars 93k, Jupiter
   * 969k km. With Table 1 rates: ~4k/3k/8k/14k/484k. */
  const tol = { mercury: 10000, venus: 10000, earth: 15000, mars: 40000,
    jupiter: 600000 };
  for (const [id, t] of Object.entries(tol)) {
    const el = PLANETS.find(x => x.id === id);
    const got = Fbare.keplerAU(el, d).toArray();
    const sp = E.get('spice-' + id, ms).map(v => v / AU_KM);
    const err = dist(got, sp) * AU_KM;
    assert.ok(err < t, `${id} fallback err ${Math.round(err)} km`);
  }
});

test('Kepler solver converges for high eccentricity', () => {
  for (const [e, Mdeg] of [[0.96714291, 354.18], [0.88, 10], [0.625, 355]]) {
    const el = { a: 17.834145, e, I: 162.26269, L: 169.75257 + Mdeg,
      lp: 169.75257, om: 58.42008, period: 27509.13 };
    const got = Fbare.keplerAU(el, -Fbare.ttMinusClockSec(0) / 86400).toArray();
    const want = elemScene(el, 0);
    assert.ok(dist(got, want) < 1e-9,
      `e=${e} M=${Mdeg} solver off by ${dist(got, want)} AU`);
  }
});

test('planet centres, not barycentres: offset magnitudes and invariant', () => {
  const ms = Date.parse('2026-12-16T12:00:00Z');
  const mag = id => Math.hypot(...E.centerOffset('spice-' + id, ms));
  assert.ok(mag('pluto') > 2100 && mag('pluto') < 2150, `pluto ${mag('pluto')}`);
  assert.ok(mag('saturn') > 150 && mag('saturn') < 320, `saturn ${mag('saturn')}`);
  assert.ok(mag('jupiter') > 40 && mag('jupiter') < 230, `jupiter ${mag('jupiter')}`);
  assert.ok(mag('neptune') > 55 && mag('neptune') < 85, `neptune ${mag('neptune')}`);
  assert.ok(mag('uranus') > 5 && mag('uranus') < 50, `uranus ${mag('uranus')}`);
  assert.ok(mag('mars') < 0.01, `mars ${mag('mars')}`);
  assert.equal(E.centerOffset('spice-earth', ms), null);
  assert.equal(E.centerOffset('spice-mercury', ms), null);
  /* Invariant: GM-weighted centre + Charon reconstructs the raw
   * barycentre row interpolation. */
  const rows = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'assets/data/spice/spice-pluto.json'), 'utf8')).rows;
  const jd = ms / 86400000 + 2440587.5 + 69.184 / 86400;
  let lo = 0; while (rows[lo + 1][0] <= jd) lo++;
  const a = rows[lo], b = rows[lo + 1], dt = (b[0] - a[0]) * 86400;
  const t = (jd - a[0]) / (b[0] - a[0]);
  const h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t;
  const h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t;
  const baryEcl = [1, 2, 3].map(i =>
    h00 * a[i] + h10 * dt * a[i + 3] + h01 * b[i] + h11 * dt * b[i + 3]);
  const bary = [baryEcl[0], baryEcl[2], -baryEcl[1]];
  const centre = E.get('spice-pluto', ms);
  const charon = E.get('charon', ms);
  const recon = centre.map((v, i) =>
    (869.6 * v + 105.88 * (v + charon[i])) / (869.6 + 105.88));
  assert.ok(dist(recon, bary) < 2,
    `pluto barycentre invariant off by ${dist(recon, bary)} km`);
  /* Velocity offset is the 24 m/s Charon reflex motion. */
  const baryVelEcl = [1, 2, 3].map(i =>
    ((6 * t * t - 6 * t) * a[i] + (-6 * t * t + 6 * t) * b[i]) / dt
    + (3 * t * t - 4 * t + 1) * a[i + 3] + (3 * t * t - 2 * t) * b[i + 3]);
  const baryVel = [baryVelEcl[0], baryVelEcl[2], -baryVelEcl[1]];
  const dv = dist(E.getState('spice-pluto', ms).v, baryVel);
  assert.ok(dv > 0.020 && dv < 0.028, `pluto velocity offset ${dv} km/s`);
  /* Outside the legacy window the correction persists (rotated edge
   * state) and is continuous across the window edge. */
  const mag2028 = Math.hypot(...E.centerOffset('spice-pluto',
    Date.parse('2028-06-01T00:00:00Z')));
  assert.ok(mag2028 > 2050 && mag2028 < 2200, `pluto 2028 offset ${mag2028}`);
  const edgeMs = (2461515.5 - 2440587.5) * 86400000 - 69184;
  const jump = dist(E.centerOffset('spice-pluto', edgeMs - 120000),
    E.centerOffset('spice-pluto', edgeMs + 120000));
  assert.ok(jump < 10, `offset continuity across legacy edge: ${jump} km/4min`);
});

test('moon interpolation: Kepler arc + perturbation beats cubic Hermite', () => {
  const manifest = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'assets/data/ephemeris/manifest.json'), 'utf8'));
  const MU = { phobos: 42828.4, deimos: 42828.4, io: 126692494, europa: 126689737,
    ganymede: 126696422, callisto: 126693713, amalthea: 126686534,
    mimas: 37931190, enceladus: 37931194, tethys: 37931228, dione: 37931260,
    rhea: 37931341, titan: 37940165, iapetus: 37931308, miranda: 5793943,
    ariel: 5794029, umbriel: 5794017, titania: 5794174, oberon: 5794144,
    proteus: 6836532, triton: 6837957, nereid: 6836531, charon: 975.48 };
  for (const key of Object.keys(manifest)) {
    const rows = JSON.parse(fs.readFileSync(
      path.join(ROOT, 'assets/data/ephemeris', key + '.json'), 'utf8')).rows;
    let cubicMax = 0, arcMax = 0;
    for (let i = 6; i < rows.length - 6; i += 37) {
      const a = rows[i - 1], b = rows[i + 1], dt = 7200;
      const cubic = [1, 2, 3].map(j =>
        0.5 * a[j] + 0.125 * dt * a[j + 3] + 0.5 * b[j] - 0.125 * dt * b[j + 3]);
      cubicMax = Math.max(cubicMax, dist(cubic, rows[i].slice(1, 4)));
      const mid = E.keplerArc(a.slice(1, 4), a.slice(4, 7), MU[key], 3600);
      const full = E.keplerArc(a.slice(1, 4), a.slice(4, 7), MU[key], dt);
      const pred = mid.p.map((x, k) => x + (b[k + 1] - full.p[k]) / 4);
      arcMax = Math.max(arcMax, dist(pred, rows[i].slice(1, 4)));
    }
    assert.ok(arcMax < cubicMax || arcMax < 0.05, /* Callisto/Iapetus/Nereid: arc worse than cubic but < 0.05 km absolute */
      `${key} LOO arc ${arcMax.toExponential(2)} vs cubic ${cubicMax.toExponential(2)} km`);
    if (key === 'amalthea') assert.ok(arcMax < 40, `amalthea LOO ${arcMax} km`);
    if (key === 'phobos') assert.ok(arcMax < 3, `phobos LOO ${arcMax} km`);
  }
  /* Node exactness and analytic velocity vs finite difference. */
  const rows = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'assets/data/ephemeris/amalthea.json'), 'utf8')).rows;
  const msAtJD = jd => (jd - 2440587.5) * 86400000 - 69184;
  const row = rows[1000];
  const atNode = E.get('amalthea', msAtJD(row[0]));
  assert.ok(dist(atNode, [row[1], row[3], -row[2]]) < 1e-6, 'amalthea node exact');
  const midMs = msAtJD((rows[1000][0] + rows[1001][0]) / 2);
  const st = E.getState('amalthea', midMs);
  const p1 = E.get('amalthea', midMs - 30000), p2 = E.get('amalthea', midMs + 30000);
  const vFd = p2.map((v, i) => (v - p1[i]) / 60);
  assert.ok(dist(st.v, vFd) < 0.01,
    `amalthea velocity analytic vs FD ${dist(st.v, vFd)} km/s`);
});

test('Voyager fallback direction matches its Horizons cache', () => {
  for (const id of ['voyager1', 'voyager2']) {
    const cr = CRAFT.find(x => x.id === id);
    for (const iso of ['2026-12-16T12:00:00Z', '2027-04-01T00:00:00Z']) {
      const ms = Date.parse(iso);
      const yrs = (ms - Date.parse(cr.refDate)) / (365.25 * 86400000);
      const au = cr.refAU + cr.auPerYr * yrs;
      const dir = [Math.cos(cr.lat * D2R) * Math.cos(cr.lon * D2R),
        Math.sin(cr.lat * D2R),
        -Math.cos(cr.lat * D2R) * Math.sin(cr.lon * D2R)];
      const fallback = dir.map(v => v * au * AU_KM);
      const cached = E.get(id, ms);
      const angle = Math.acos(Math.max(-1, Math.min(1,
        fallback.reduce((s, v, i) => s + v * cached[i], 0)
        / Math.hypot(...fallback) / Math.hypot(...cached)))) / D2R;
      assert.ok(angle < 0.1, `${id} ${iso} fallback angle ${angle} deg`);
      assert.ok(Math.abs(Math.hypot(...fallback) - Math.hypot(...cached))
        < 0.02 * AU_KM, `${id} ${iso} fallback radius`);
    }
  }
});

test('wiring: SPICE-first drawn path, centre systems, SBDB elements', () => {
  assert.doesNotMatch(app, /z\*s\*0\.999/, 'z flattening gone');
  assert.match(app, /function keplerPos\(el,d\)\{[\s\S]{0,800}?UniverseEphemeris\?\.getInto\?\.\('spice-'\+el\.id/);
  assert.match(app, /JD 2461200\.5 TDB/);
  assert.match(app, /rates:\[/);
  assert.match(ephSrc, /const CENTER_SYSTEMS=\{/);
  assert.match(ephSrc, /'spice-pluto':\{mu:869\.6/);
  assert.match(ephSrc, /function keplerArc\(r0,v0,mu,dt\)/);
});
