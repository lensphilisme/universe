/* Polish38 — Observation / deep-space realism audit.
 * Headline before-fix errors (quantified in polish38.md):
 *  - radecVec was a mirrored frame: Sagittarius A* 144.7deg, Sirius
 *    118.9deg, Proxima 54.0deg from true RA/Dec directions; HYG sky
 *    rotated 46.9deg (2*eps) against the planets; Milky Way disc
 *    normal 46.1deg from the north galactic pole; DEEP markers at
 *    golden-angle schematic directions; OpenNGC shell at scene
 *    r=11800, beyond the observable-edge shell (6517).
 *  - Voyager fallback fixed direction drifted ~3.4/6.7 AU per decade
 *    outside its Horizons cache; New Horizons direction 6.2deg off.
 *  - TRAPPIST-1 b radius 0.79 Re (planet d's value; real 1.12),
 *    distance 39.5 ly pre-Gaia (real 40.66); Epsilon Eridani b
 *    e=0.70 drawn as a circle; cosmic-web filler at scene radii
 *    spanning 63 ly..2.5B ly and 380-880 (inside Neptune's orbit).
 *  - Observer transit threw under reverse timelapse.
 * Tests execute production functions/data extracted from observation-app.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
/* deep-local-54 markers: app.js carries @world:observation stub strings
   (empty catalogues, inert radecVec) before the real blocks, so naive
   extraction finds the stub. Read the generated Observation bundle,
   which ships the real blocks; Simulation bundle must ship stubs only. */
const app = fs.readFileSync(path.join(ROOT, 'observation-app.js'), 'utf8');
const simApp = fs.readFileSync(path.join(ROOT, 'simulation-app.js'), 'utf8');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const CEPS = Math.cos(EPS), SEPS = Math.sin(EPS);
const AU_KM = 149597870.7;

/* Minimal THREE.Vector3 stand-in for extracted production functions. */
class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  normalize() { const n = this.length() || 1; return new V3(this.x / n, this.y / n, this.z / n); }
  toArray() { return [this.x, this.y, this.z]; }
}
const THREE = { Vector3: V3 };
function extractFn(name) {
  const i = app.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' exists');
  let depth = 0, j = app.indexOf('{', i);
  for (let k = j; k < app.length; k++) {
    if (app[k] === '{') depth++;
    else if (app[k] === '}' && --depth === 0) { j = k; break; }
  }
  return eval('(' + app.slice(i, j + 1) + ')');
}
function grabVar(name) {
  const i = app.indexOf('var ' + name + '=');
  assert.ok(i >= 0, name);
  const end = app.indexOf('];', i);
  return eval(app.slice(i + 4 + name.length + 1, end + 1));
}
const radecVec = extractFn('radecVec');
const uniLy = extractFn('uniLy');
const oortR = extractFn('oortR');
const escapePosAU = extractFn('escapePosAU');
const angleDeg = (a, b) => {
  const na = Math.hypot(...a), nb = Math.hypot(...b);
  const c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (na * nb);
  return Math.acos(Math.max(-1, Math.min(1, c))) / D2R;
};
/* Independent equatorial -> scene (x, z_ecl, -y_ecl) oracle. */
function eqScene(raH, dec) {
  const ra = raH * 15 * D2R, dc = dec * D2R;
  const x = Math.cos(dc) * Math.cos(ra), y = Math.cos(dc) * Math.sin(ra), z = Math.sin(dc);
  return [x, -SEPS * y + CEPS * z, -CEPS * y - SEPS * z];
}

test('radecVec: true RA/Dec in the planet scene frame', () => {
  for (const [name, ra, dec] of [
    ['Sgr A*', 17.761, -29.008], ['Proxima', 14.495, -62.68],
    ['Sirius', 6.752, -16.72], ['TRAPPIST-1', 23.108, -5.043],
    ['NCP', 0, 90], ['Vega', 18.616, 38.78], ['M31', 0.712, 41.27],
  ]) {
    const v = radecVec(ra, dec, 1000).toArray();
    assert.ok(Math.abs(Math.hypot(...v) - 1000) < 1e-9, name + ' radius');
    assert.ok(angleDeg(v, eqScene(ra, dec)) < 1e-6, name + ' direction');
  }
  /* June-solstice Sun: RA 6h, Dec +eps = ecliptic lon 90, lat 0.
     Heliocentric Earth sits at lon 270 -> scene (0,0,+r), so the Sun
     direction from Earth is scene (0,0,-1). */
  const sol = radecVec(6, 23.439281, 1).toArray();
  assert.ok(angleDeg(sol, [0, 0, -1]) < 0.01, 'solstice Sun direction');
  /* Vernal equinox RA0 Dec0 -> scene +x. */
  assert.ok(angleDeg(radecVec(0, 0, 1).toArray(), [1, 0, 0]) < 1e-9);
});

test('HYG sky root rotation aligns catalogue with planets', () => {
  assert.match(app, /root\.rotation\.set\(-Math\.PI\/2-23\.4392911\*Math\.PI\/180,0,0\)/);
  /* Rx(-90-eps) applied to equatorial solstice direction = (0,0,-1). */
  const th = -Math.PI / 2 - EPS;
  const y = Math.cos(23.439281 * D2R), z = Math.sin(23.439281 * D2R);
  const out = [0, y * Math.cos(th) - z * Math.sin(th), y * Math.sin(th) + z * Math.cos(th)];
  assert.ok(angleDeg(out, [0, 0, -1]) < 0.01);
});

test('DEEP catalogue: every object carries real RA/Dec, builder uses it', () => {
  const DEEP = grabVar('DEEP');
  const DEEPX = grabVar('DEEPX');
  const all = DEEP.concat(DEEPX);
  assert.ok(all.length >= 24);
  for (const o of all) {
    assert.ok(Number.isFinite(o.ra) && Number.isFinite(o.dec), o.n + ' coords');
    assert.ok(o.ra >= 0 && o.ra < 24 && Math.abs(o.dec) <= 90, o.n + ' range');
  }
  const m31 = all.find(o => o.n.startsWith('Andromeda'));
  assert.ok(Math.abs(m31.ra - 0.712) < 0.01 && Math.abs(m31.dec - 41.27) < 0.1);
  assert.match(app, /if\(isFinite\(dobj\.ra\)&&isFinite\(dobj\.dec\)\)\{dpos=radecVec\(dobj\.ra,dobj\.dec,R\)\}/);
  assert.doesNotMatch(app, /function galaxyTex|galaxyTex\(/, 'polish10 painted galaxy sprites stay deleted');
});

test('scale ladder monotonic; catalogue shell inside observable edge', () => {
  const ladder = [uniLy(4.2465), uniLy(40.66), uniLy(26670), uniLy(2.54e6),
    uniLy(53.5e6), uniLy(700e6), uniLy(4.65e10)];
  for (let i = 1; i < ladder.length; i++) assert.ok(ladder[i] > ladder[i - 1]);
  assert.ok(oortR(100000) < uniLy(4.2465), 'Oort outer inside Proxima');
  assert.ok(oortR(2000) > 172.66 * 20, 'Oort inner beyond Voyager 1 scene radius');
  assert.match(app, /R=5850;/);
  assert.ok(5850 < uniLy(4.65e10), 'OpenNGC chart shell inside edge shell');
  /* Cosmic-web filler on the catalogued-structure shell, not inside
     Neptune (601) or spanning 63 ly..2.5B ly. */
  assert.match(app, /rr=5650\+rnd\(\)\*450/);
  assert.match(app, /rr2=5600\+rnd\(\)\*500/);
  assert.doesNotMatch(app, /rr2=380\+rnd/);
});

test('Milky Way disc: NGP normal basis + real radius ratio', () => {
  assert.match(app, /radecVec\(12\.857,27\.128,1\)/);
  assert.match(app, /r=14\+t\*236/);
  const ratio = 250 / Math.hypot(120, 60);
  assert.ok(Math.abs(ratio - 1.86) < 0.01, 'disc radius / Sun-centre ratio');
  /* NGP is ~90deg from Sgr A* direction (galactic plane contains GC). */
  const ngp = radecVec(12.857, 27.128, 1).toArray();
  const gc = radecVec(17.761, -29.008, 1).toArray();
  assert.ok(Math.abs(angleDeg(ngp, gc) - 90) < 0.5);
});

test('ISM wind flows from measured upstream direction; Oort spherical', () => {
  assert.match(app, /lo=75\.59\*D2R,la=-5\.14\*D2R/);
  assert.doesNotMatch(app, /Math\.cos\(ph\)\*0\.82/);
  /* Motion direction ecliptic lon/lat from scene vector. */
  const lo = 75.59 * D2R, la = -5.14 * D2R;
  const scene = [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
  const ecl = [scene[0], -scene[2], scene[1]];
  assert.ok(Math.abs(Math.atan2(ecl[1], ecl[0]) / D2R - 75.59) < 1e-9);
  assert.ok(Math.abs(Math.asin(ecl[2]) / D2R + 5.14) < 1e-9);
});

test('Voyager fallback: state-vector propagation vs Horizons cache', () => {
  const CRAFT = grabVar('CRAFT');
  for (const id of ['voyager1', 'voyager2']) {
    const cr = CRAFT.find(c => c.id === id);
    assert.ok(Array.isArray(cr.velAUyr), id + ' velocity vector');
    const refMs = Date.parse(cr.refDate);
    const p0 = escapePosAU(cr, refMs);
    assert.ok(Math.abs(p0.length() - cr.refAU) < 0.01, id + ' ref radius');
    /* Cache-end oracle: last Horizons row (2027-04-23). */
    const rows = JSON.parse(fs.readFileSync(
      path.join(ROOT, 'assets/data/ephemeris', id + '.json'), 'utf8')).rows;
    const last = rows[rows.length - 1];
    const endMs = Date.UTC(2027, 3, 23);
    const pEnd = escapePosAU(cr, endMs).toArray();
    const trueScene = [last[1] / AU_KM, last[3] / AU_KM, -last[2] / AU_KM];
    const errAU = Math.hypot(pEnd[0] - trueScene[0], pEnd[1] - trueScene[1], pEnd[2] - trueScene[2]);
    assert.ok(errAU < 0.01, id + ' cache-end error ' + errAU + ' AU');
    /* Direction actually moves (fixed-direction fallback did not). */
    const p10 = escapePosAU(cr, refMs + 10 * 365.25 * 86400000).toArray();
    assert.ok(angleDeg(p0.toArray(), p10) > 0.5, id + ' direction drifts with velocity');
    /* Total speed from vector, not radial rate. */
    const speed = Math.hypot(...cr.velAUyr) * 4.74047;
    assert.ok(speed > cr.auPerYr * 4.74047, id + ' total > radial');
  }
  const v1 = CRAFT.find(c => c.id === 'voyager1');
  assert.ok(Math.abs(Math.hypot(...v1.velAUyr) * 4.74047 - 16.92) < 0.02);
  const v2 = CRAFT.find(c => c.id === 'voyager2');
  assert.ok(Math.abs(Math.hypot(...v2.velAUyr) * 4.74047 - 15.26) < 0.02);
});

test('New Horizons refit direction and radius at current epoch', () => {
  const CRAFT = grabVar('CRAFT');
  const nh = CRAFT.find(c => c.id === 'newhorizons');
  assert.equal(nh.lon, 288.55); assert.equal(nh.lat, 2.0);
  const p = escapePosAU(nh, Date.parse('2026-12-16'));
  assert.ok(Math.abs(p.length() - 66.31) < 0.02, '66.31 AU on 2026-12-16');
});

test('TRAPPIST-1 data: b radius, a/e, Gaia distance, starlight', () => {
  const TRAPPIST = grabVar('TRAPPIST');
  const b = TRAPPIST[0], e = TRAPPIST[3];
  assert.equal(b[0], 'b'); assert.ok(Math.abs(b[2] - 1.12) < 0.01, 'b radius 1.12 Re');
  assert.ok(Math.abs(e[4] - 0.02925) < 0.001, 'e semi-major axis');
  const fluxE = 0.000552 / (e[4] * e[4]);
  assert.ok(Math.abs(fluxE - 0.65) < 0.05, 'e starlight ~0.65 Earth');
  for (const tp of TRAPPIST) assert.ok(tp[5] < 0.02, 'TTV eccentricities small');
  assert.match(app, /uniLy\(40\.66\)/);
  assert.doesNotMatch(app, /dist:'39\.5 ly'/);
});

test('exoplanet systems: host mass/luminosity, Kepler a, flux, eccentricity', () => {
  const SYS = grabVar('EXO_SYSTEMS');
  assert.ok(SYS.length >= 9);
  for (const sys of SYS) {
    assert.ok(sys.hostMass > 0 && sys.lum > 0, sys.host + ' mass/lum');
    for (const pl of sys.planets) assert.ok(pl.per > 0, pl.n + ' period');
  }
  const prox = SYS.find(s => s.id === 'proxima');
  const pb = prox.planets.find(p => p.n.endsWith(' b'));
  const aB = Math.cbrt(prox.hostMass * Math.pow(pb.per / 365.25, 2));
  assert.ok(Math.abs(aB - 0.0486) < 0.002, 'Proxima b a');
  assert.ok(Math.abs(prox.lum / (aB * aB) - 0.66) < 0.08, 'Proxima b starlight');
  const eps = SYS.find(s => s.id === 'epseri');
  const eb = eps.planets[0];
  assert.equal(eb.ecc, 0.70);
  const aE = Math.cbrt(eps.hostMass * Math.pow(eb.per / 365.25, 2));
  assert.ok(Math.abs(aE * (1 - eb.ecc) - 1.01) < 0.15, 'Eps Eri b periapsis ~1 AU');
  assert.ok(Math.abs(aE * (1 + eb.ecc) - 5.74) < 0.4, 'Eps Eri b apoapsis ~5.7 AU');
  /* Kepler motion wired, e=0 reduces to circle. */
  assert.match(app, /E-=\(E-e\*Math\.sin\(E\)-M\)\/\(1-e\*Math\.cos\(E\)\)/);
  assert.match(app, /\(Math\.cos\(E\)-e\)\*x\.d/);
});

test('observer transit: reverse timelapse intercept is valid', () => {
  const Obs = createRequire(import.meta.url)('../universe-observation.js');
  const targetAt = ms => [384400 + ms / 3600000, 0, 0];
  const r = Obs.predictiveIntercept({
    startKm: [0, 0, 0], epochMs: 10000000, durationMs: -3600000,
    targetAt, arrivalOffsetKm: [7000, 0, 0],
  });
  assert.equal(r.arrivalEpochMs, 10000000 - 3600000);
  assert.ok(Math.abs(r.arrivalKm[0] - (targetAt(r.arrivalEpochMs)[0] + 7000)) < 1e-6);
  assert.match(app, /var simDurMs=S\.clock\.paused\?0:durMs\*S\.clock\.speed\*S\.clock\.dirSign;/); /* deep-local-65 */
});

test('mode separation + connected travel pins intact', () => {
  /* Simulation hides log-scale schematic layers instantly. */
  assert.match(app, /if\(_simTS\)\{T\.stars=0;T\.deep=0;T\.milky=0;T\.cosmic=0;/);
  /* Observation teleport creates no propulsion/fuel state. */
  assert.match(app, /function observationTeleport\(to,opts\)/);
  assert.match(app, /S\.flight\.simOrbit=null;S\.flight\.physicalTransfer=null;observerTransit=null;simLocationId=to;\s*\n\s*enterOrbit/);
  /* Simulation never degrades into cinematic travel. */
  assert.match(app, /No powered maneuver available/); /*162 code anchor: bundle comments stripped*/
  /* deep-local-98: voyage table deleted with dead flight stack;
   * connected travel is teleport/fly, no voyage distances. */
  assert.doesNotMatch(app, /var VOYAGES=/); /* inert name deleted */
  assert.doesNotMatch(app, /ly:40\.66/);
  assert.match(app, /function startObserverTransit\(from,to,opts\)/);
  assert.doesNotMatch(app, /If the honest duration at that speed exceeds/);
});

test('simulation bundle ships observatory stubs only (deep-local-54 markers)', () => {
  assert.match(simApp, /var TRAPPIST=\[\];var DEEP=\[\];/);
  assert.match(simApp, /function radecVec\(\)\{return new THREE\.Vector3\(\)\}/);
  assert.doesNotMatch(simApp, /1\.511,1\.12/);
  assert.match(app, /var TRAPPIST=\[\['b',1\.511,1\.12/);
});
