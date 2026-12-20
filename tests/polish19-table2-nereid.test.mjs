/* Polish19 — Standish Table 2 outer planets + Nereid eccentric
 * fallback + Kepler-arc centre-correction extrapolation.
 * Measured before the fix:
 *  - Elements fallback was Table 1 only, extrapolated without limit
 *    outside its 1800-2050 fit: at year 1000 it sits 14.7M (Jupiter)
 *    to 115M km (Saturn) from Astronomy Engine; at 3000, 22.5M to
 *    107M km. Standish Tables 2a+2b (3000 BC-3000 AD) stay inside
 *    their nominal longitude errors there (0.42M-9.96M km from AE
 *    at the sampled far epochs). The Table 2b b/c/s/f terms belong
 *    to the Table 2a element set: adding them to Table 1 instead
 *    would put Uranus 48M km and Neptune 53M km from SPICE at 2026.
 *  - Nereid outside the Horizons cache flew an arbitrary-phase
 *    circle at fixed 5,513,400 km: mean error 4.28M km, max 9.85M
 *    km against the cached vectors, periapsis-apoapsis swing
 *    (1.40M-9.63M km) deleted.
 *  - Centre-correction moon extrapolation rotated the edge state
 *    circularly: Nereid up to 14.4M km off across the cache window
 *    in an extrapolation test (4.4 km of Neptune centre error after
 *    GM weighting), Titan 111k km (26 km of Saturn centre error).
 * These tests execute the production functions extracted from
 * app.js and the real universe-ephemeris.js against SPICE,
 * Astronomy Engine and the cached Horizons vectors as oracles. */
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
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function grab(name) {
  const i = app.indexOf('var ' + name + '=[');
  return eval(app.slice(i + 4 + name.length + 1, app.indexOf('];', i) + 1));
}
const PLANETS = (() => { let p = grab('PLANETS'); const i = app.indexOf('\nPLANETS=[');
  if (i >= 0) { let PLANETS = p; eval(app.slice(i + 1, app.indexOf('}]);', i) + 4)); p = PLANETS; }
  return p; })(); /* deep-local-82 PLANETS rest concat */
const OUTER = ['jupiter', 'saturn', 'uranus', 'neptune'];
const elOf = id => PLANETS.find(x => x.id === id);

/* Standish tables as published (JPL Approximate Positions of the
 * Planets), transcribed here as the oracle the production data is
 * pinned against. Row: [a,e,I,L,lp,om, da,de,dI,dL,dlp,dom] and
 * for Table 2 additionally [b,c,s,f]. */
const T1 = {
  jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
};
const T2 = {
  jupiter: [5.20248019, 0.04853590, 1.29861416, 34.33479152, 14.27495244, 100.29282654, -0.00002864, 0.00018026, -0.00322699, 3034.90371757, 0.18199196, 0.13024619, -0.00012452, 0.06064060, -0.35635438, 38.35125000],
  saturn: [9.54149883, 0.05550825, 2.49424102, 50.07571329, 92.86136063, 113.63998702, -0.00003065, -0.00032044, 0.00451969, 1222.11494724, 0.54179478, -0.25015002, 0.00025899, -0.13434469, 0.87320147, 38.35125000],
  uranus: [19.18797948, 0.04685740, 0.77298127, 314.20276625, 172.43404441, 73.96250215, -0.00020455, -0.00001550, -0.00180155, 428.49512595, 0.09266985, 0.05739699, 0.00058331, -0.97731848, 0.17689245, 7.67025000],
  neptune: [30.06952752, 0.00895439, 1.77005520, 304.22289287, 46.68158724, 131.78635853, 0.00006447, 0.00000818, 0.00022400, 218.46515314, 0.01009938, -0.00606302, -0.00041348, 0.68346318, -0.10162547, 7.67025000],
};
/* Independent Standish propagation, scene axes AU. extra=true adds
 * the Table 2b terms to M (only valid with the Table 2a row). */
function standish(row, T, extra) {
  const a = row[0] + row[6] * T, e = row[1] + row[7] * T,
    I = row[2] + row[8] * T, L = row[3] + row[9] * T,
    lp = row[4] + row[10] * T, om = row[5] + row[11] * T;
  let Mdeg = L - lp;
  if (extra) Mdeg += row[12] * T * T + row[13] * Math.cos(row[15] * T * D2R)
    + row[14] * Math.sin(row[15] * T * D2R);
  let M = ((Mdeg % 360) + 360) % 360 * D2R, E = M;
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
function buildF(window, astro) {
  return new Function('D2R', 'CEPS', 'SEPS', 'J2000', 'bodyPositionKm',
    'Astronomy', 'THREE', 'window', 'UScale', 'dispDist', 'AU_KM',
    segA + segK + segB + segM +
    ';return {keplerAU,keplerPos,elementsAU,moonOffsetKm,ttMinusClockSec};')(
    D2R, Math.cos(EPS), Math.sin(EPS), J2000, () => null, astro,
    { Vector3: V3 }, window,
    { AU_KM, circularOffset: (r, a, i) =>
      [r * Math.cos(a), r * Math.sin(a) * Math.sin(i),
       r * Math.sin(a) * Math.cos(i)] },
    a => a * 20, AU_KM);
}
const Fbare = buildF({}, undefined); /* no cache, no AE: elements only */
/* Clock days for a TT epoch T centuries past J2000 (elementsAU adds
 * TT-clock itself; pre-1972 the clock is UT1, DeltaT from the same
 * production table, so invert it). */
const dClockForT = T => {
  const dTT = T * 36525;
  return dTT - Fbare.ttMinusClockSec(dTT) / 86400;
};

test('Table 2a/2b data pinned; Table 1 untouched inside 1800-2050', () => {
  for (const id of OUTER) {
    assert.deepEqual(elOf(id).t2, T2[id], `${id} t2 row`);
    assert.deepEqual([elOf(id).a, elOf(id).e, elOf(id).I, elOf(id).L,
      elOf(id).lp, elOf(id).om, ...elOf(id).rates], T1[id], `${id} t1 row`);
  }
  /* Polish20 added the inner Table 2a rows (12 entries, no 2b);
   * pinned in polish20. Outer rows carry the 2b terms. */
  for (const id of ['mercury', 'venus', 'earth', 'mars'])
    assert.equal(elOf(id).t2.length, 12, `${id} t2 is Table 2a only`);
  /* Inside the fit interval production is Table 1 exactly — the
   * 2b terms are NOT added to it (that mix is 48M km off for
   * Uranus at 2026). */
  for (const T of [-1.99, -1, 0, 0.269, 0.49]) {
    for (const id of OUTER) {
      const got = Fbare.elementsAU(elOf(id), dClockForT(T)).toArray();
      assert.ok(dist(got, standish(T1[id], T, false)) < 1e-9,
        `${id} T=${T} is Table 1`);
      const wrongMix = standish([...T1[id], ...T2[id].slice(12)], T, true);
      if (T === 0.269 && (id === 'uranus' || id === 'neptune'))
        assert.ok(dist(got, wrongMix) * AU_KM > 1e7,
          `${id} is not the Table1+2b mix`);
    }
  }
  /* And Table 1 at 2026 stays at its polish18 accuracy vs SPICE. */
  const ms = Date.parse('2026-12-16T12:00:00Z');
  const d = (ms - J2000) / 86400000;
  const tol = { jupiter: 600000, saturn: 2000000, uranus: 900000,
    neptune: 800000 };
  for (const id of OUTER) {
    const got = Fbare.keplerAU(elOf(id), d).toArray();
    const sp = E.get('spice-' + id, ms).map(v => v / AU_KM);
    assert.ok(dist(got, sp) * AU_KM < tol[id],
      `${id} 2026 fallback err ${Math.round(dist(got, sp) * AU_KM)} km`);
  }
});

test('outside 1800-2050 production is Table 2a+2b, far closer than Table 1 extrapolation', () => {
  const names = { jupiter: 'Jupiter', saturn: 'Saturn',
    uranus: 'Uranus', neptune: 'Neptune' };
  for (const T of [-10, -5, -2.01, 0.51, 1, 5, 10]) {
    for (const id of OUTER) {
      const got = Fbare.elementsAU(elOf(id), dClockForT(T)).toArray();
      assert.ok(dist(got, standish(T2[id], T, true)) < 1e-9,
        `${id} T=${T} is Table 2a+2b`);
    }
  }
  /* Against Astronomy Engine (independent VSOP87) at far epochs:
   * Table 2 inside its nominal errors, Table 1 extrapolation
   * degrees away. Measured T2-AE at 1000/3000: 0.42M-8.49M km;
   * T1-AE 14.7M-115M km. */
  for (const yr of [1000, 3000]) {
    const T = (yr - 2000) / 100, dTT = T * 36525;
    for (const id of OUTER) {
      const ae = aeScene(names[id], dTT);
      const t2err = dist(standish(T2[id], T, true), ae) * AU_KM;
      const t1err = dist(standish(T1[id], T, false), ae) * AU_KM;
      assert.ok(t2err < 1.2e7, `${id} ${yr} T2-AE ${Math.round(t2err)} km`);
      assert.ok(t1err > 3 * t2err,
        `${id} ${yr} T1 extrapolation ${Math.round(t1err)} vs T2 ${Math.round(t2err)} km`);
    }
  }
  /* Drawn = 20 x physics on the elements path at far epochs too. */
  for (const T of [-10, 5]) {
    for (const id of OUTER) {
      const d = dClockForT(T);
      const pos = Fbare.keplerPos(elOf(id), d).toArray();
      const au = Fbare.keplerAU(elOf(id), d).toArray();
      assert.ok(dist(pos, au.map(v => v * 20)) < 1e-9,
        `${id} T=${T} drawn != 20x physics`);
    }
  }
});

test('table switch happens at the fit boundary, jump is the Table 2 fit error', () => {
  /* Measured jumps at the boundary: T=0.5 Jupiter 351k, Saturn
   * 3.89M, Uranus 5.84M, Neptune 1.85M km; T=-2 up to 12.8M km
   * (Uranus). SPICE/AE are primary, so this is fallback-only. */
  const bound = { jupiter: 1.1e6, saturn: 7.1e6, uranus: 1.6e7,
    neptune: 4e6 };
  for (const Tb of [-2, 0.5]) {
    for (const id of OUTER) {
      const inside = Fbare.elementsAU(elOf(id),
        dClockForT(Tb - Math.sign(Tb) * 1e-6)).toArray();
      const outside = Fbare.elementsAU(elOf(id),
        dClockForT(Tb + Math.sign(Tb) * 1e-6)).toArray();
      const jump = dist(inside, outside) * AU_KM;
      assert.ok(jump > 1e5 && jump < bound[id],
        `${id} boundary T=${Tb} jump ${Math.round(jump)} km`);
    }
  }
});

test('Nereid fallback is the real eccentric orbit, not a circle', () => {
  const rows = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'assets/data/ephemeris/nereid.json'), 'utf8')).rows;
  const mr = { mn: { n: 'Nereid', dist: 5513400, per: 360.14 }, phase: 0.5 };
  const msAtJD = jd => (jd - 2440587.5) * 86400000 - 69184;
  let sum = 0, max = 0, n = 0, oldSum = 0;
  for (let i = 0; i < rows.length; i += 24) {
    const r = rows[i], ms = msAtJD(r[0]);
    const truth = [r[1], r[3], -r[2]]; /* ecliptic -> scene */
    const got = Fbare.moonOffsetKm(mr, ms); /* no cache: fallback */
    const err = dist(got, truth);
    sum += err; max = Math.max(max, err); n++;
    /* The old arbitrary-phase circle, for scale. */
    const ang = 22 * 2.399 + (r[0] - 2451545) / 360.14 * 2 * Math.PI;
    const incl = Math.asin(0.18);
    const old = [5513400 * Math.cos(ang),
      5513400 * Math.sin(ang) * Math.sin(incl),
      5513400 * Math.sin(ang) * Math.cos(incl)];
    oldSum += dist(old, truth);
  }
  assert.ok(sum / n < 6000, `nereid fallback mean err ${Math.round(sum / n)} km`);
  assert.ok(max < 10000, `nereid fallback max err ${Math.round(max)} km`);
  assert.ok(oldSum / n > 100 * (sum / n),
    `old circle mean ${Math.round(oldSum / n)} km vs new ${Math.round(sum / n)} km`);
  /* Edge continuity: fallback meets the cache at both ends. */
  for (const r of [rows[0], rows[rows.length - 1]]) {
    const err = dist(Fbare.moonOffsetKm(mr, msAtJD(r[0])),
      [r[1], r[3], -r[2]]);
    assert.ok(err < 10000, `nereid edge jump ${Math.round(err)} km`);
  }
  /* The swing itself, sampled over a full period in 2035, and the
   * vis-viva speed ratio periapsis/apoapsis = (1+e)/(1-e) ~ 6.9. */
  let rMin = Infinity, rMax = 0, vMin = Infinity, vMax = 0;
  const t0 = Date.UTC(2035, 0, 1);
  for (let day = 0; day < 361; day++) {
    const ms = t0 + day * 86400000;
    const p = Fbare.moonOffsetKm(mr, ms);
    const p2 = Fbare.moonOffsetKm(mr, ms + 3600000);
    const r = Math.hypot(...p), v = dist(p, p2) / 3600;
    rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
    vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
  }
  assert.ok(rMin > 1.35e6 && rMin < 1.45e6, `nereid periapsis ${Math.round(rMin)} km`);
  assert.ok(rMax > 9.5e6 && rMax < 9.75e6, `nereid apoapsis ${Math.round(rMax)} km`);
  assert.ok(vMax / vMin > 5.5 && vMax / vMin < 8,
    `nereid speed ratio ${(vMax / vMin).toFixed(2)}`);
});

test('centre correction extrapolates on the Kepler arc, stays physical', () => {
  assert.match(ephSrc,
    /keplerArcInto\(_edgeP,_edgeV,muTot,\(jd-rows\[eo\]\)\*86400,out\)/ /* deep-local-102 Into form, bit-identical */);
  /* Continuity across the legacy window edge (arc starts exactly
   * on the edge state). */
  const edgeMs = (2461515.5 - 2440587.5) * 86400000 - 69184;
  for (const id of ['jupiter', 'saturn', 'neptune', 'pluto']) {
    const jump = dist(E.centerOffset('spice-' + id, edgeMs - 120000),
      E.centerOffset('spice-' + id, edgeMs + 120000));
    assert.ok(jump < 10, `${id} centre offset edge jump ${jump.toFixed(2)} km/4min`);
  }
  /* Offset magnitudes remain the physical ones years/decades out
   * (Triton/Charon/Titan reflex motion), not frozen or blown up. */
  const mag = (id, iso) =>
    Math.hypot(...E.centerOffset('spice-' + id, Date.parse(iso)));
  assert.ok(mag('neptune', '2035-06-01T00:00:00Z') > 65
    && mag('neptune', '2035-06-01T00:00:00Z') < 85, 'neptune 2035 offset');
  assert.ok(mag('pluto', '2100-01-01T00:00:00Z') > 2100
    && mag('pluto', '2100-01-01T00:00:00Z') < 2150, 'pluto 2100 offset');
  assert.ok(mag('saturn', '2035-06-01T00:00:00Z') > 250
    && mag('saturn', '2035-06-01T00:00:00Z') < 320, 'saturn 2035 offset');
});

test('wiring: one elements evaluator, Nereid branch, panels teach it', () => {
  assert.match(app, /function elementsAU\(el,d\)\{/);
  assert.match(app, /if\(t2&&t2\.length>12\)Mdeg\+=t2\[12\]\*T\*T\+t2\[13\]\*Math\.cos\(t2\[15\]\*T\*D2R\)/);
  assert.match(app, /var T=dTT\/36525,t2=\(el\.t2&&\(T<-2\|\|T>0\.5\)\)\?el\.t2:null;/);
  assert.match(app, /nereid:\[5515878\.3433,0\.74614159/); /* polish21: ECC_FALLBACK table row */
  assert.match(app, /360\/360\.133039/);
  assert.match(app, /that swing is in the drawn orbit/);
  assert.match(app, /their real eccentric Kepler orbits outside it, periapsis–apoapsis swings included for every moon/ /* polish21: all moons, not three */);
  /* Orbit line stays the single Table 1 ellipse. */
  assert.match(app, /t2 deliberately not copied/);
});
