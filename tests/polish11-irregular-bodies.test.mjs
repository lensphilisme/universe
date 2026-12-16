/* Polish11 — irregular bodies real axes + Haumea pole. Top finds:
 * Deimos/Amalthea/Proteus rendered as spheres while their panels
 * called them irregular; Makemake/Eris oblateness unexamined (one
 * is ~1% flattened, the other measured spherical — neither is a
 * rugby ball); Nereid's shape is genuinely unknown, so no axes may
 * be invented for it; Haumea's pole was tilt 0 (ring/equator in the
 * ecliptic) against a measured 87 deg obliquity. Audit also found
 * the mean-radius floors inside the long axis: orbitBounds minimum
 * orbit (Amalthea 86 km < a=125 km; Haumea 821 < 1161), destination
 * range floor, moon visRadiusFactor never set, planet collision
 * sphere at vr, observer axesM [a,c,a] overstating z by a/b. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.UniverseRealism = require('../universe-realism.js');
const Realism = globalThis.UniverseRealism;
const Observer = require('../universe-observer.js');
require('../universe-descent-visual.js');
const Descent = globalThis.UniverseDescentVisual;
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const B = Realism.BODIES;

test('Deimos/Amalthea/Proteus are measured triaxial ellipsoids', () => {
  assert.deepEqual(B.deimos.axesKm, [8.04, 5.89, 5.11], 'Ernst et al. SPC best-fit ellipsoid');
  assert.equal(B.deimos.radiusKm, 6.27, 'mean radius from shape-model volume');
  assert.deepEqual(B.amalthea.axesKm, [125, 73, 64], '250x146x128 km, Galileo');
  assert.deepEqual(B.proteus.axesKm, [220, 208, 202], 'NASA fact-sheet radii / Karkoschka 440x416x404');
  for (const id of ['deimos', 'amalthea', 'proteus', 'haumea']) {
    const b = B[id], volR = Math.cbrt(b.axesKm[0] * b.axesKm[1] * b.axesKm[2]);
    assert.ok(Math.abs(volR - b.radiusKm) / b.radiusKm < 0.01,
      `${id} ellipsoid volume-equivalent radius ${volR.toFixed(2)} ~ radiusKm ${b.radiusKm}`);
    assert.equal(b.equatorialRadiusKm, b.axesKm[0], `${id} max radius for culling`);
    assert.equal(b.polarRadiusKm, b.axesKm[2], `${id} polar = c`);
    assert.equal(Realism.maxRadiusKm(b), b.axesKm[0]);
  }
  /* Same geometry scale rule as Haumea in BOTH builders. */
  const scales = app.match(/axesKm\[0\]\/[^,]+,[\w.]+\.axesKm\[2\]\/[^,]+,[\w.]+\.axesKm\[1\]\//g) || [];
  assert.ok(scales.length >= 2, 'planet + moon builders scale x=a, y=c, z=b');
  assert.match(app, /16\.1 × 11\.8 × 10\.2 km \(triaxial\)/, 'Deimos panel dimensions');
  assert.match(app, /250 × 146 × 128 km \(triaxial\)/, 'Amalthea panel dimensions');
  assert.match(app, /440 × 416 × 404 km \(triaxial\)/, 'Proteus panel dimensions');
  assert.match(app, /mn\.dims\|\|mn\.d\.toLocaleString/, 'moon panel shows dimensions, not just mean diameter');
});

test('Makemake ~1% oblate, Eris measured spherical, Nereid shape not invented', () => {
  assert.equal(B.makemake.equatorialRadiusKm, 717, '1434 km equatorial (Brown et al. 2013 reanalysis)');
  assert.equal(B.makemake.polarRadiusKm, 710, '~1420 km polar, flattening ~0.01');
  assert.ok(!B.makemake.axesKm, 'Makemake is an oblate spheroid, not triaxial');
  assert.equal(B.eris.equatorialRadiusKm, 1163);
  assert.equal(B.eris.polarRadiusKm, 1163, 'Eris close to spherical (Sicardy et al. 2011) — sphere is measured');
  assert.ok(!B.nereid.axesKm && !B.nereid.equatorialRadiusKm,
    'Nereid shape unknown (a:c <= 1.3 only): no invented ellipsoid');
  assert.match(app, /shape is unknown/, 'Nereid panel discloses the placeholder sphere');
  assert.match(app, /1,434 × ~1,420 km \(equatorial × polar\)/, 'Makemake panel dimensions');
  assert.match(app, /close to spherical, 2,326 ± 12 km/, 'Eris panel states the measured sphere');
});

test('orbit/range/collision floors clear the long axis, not the mean radius', () => {
  for (const id of ['amalthea', 'haumea', 'deimos', 'proteus']) {
    const bounds = Realism.orbitBounds(id);
    assert.ok(bounds.minKm > B[id].axesKm[0],
      `${id} min orbit ${bounds.minKm.toFixed(1)} km clears a=${B[id].axesKm[0]} km`);
    assert.ok(bounds.defaultKm >= bounds.minKm, `${id} default orbit outside the body`);
  }
  assert.match(app, /maxRadiusKm\(b\)\*1\.001/, 'destination range floor uses max axis');
  assert.match(app, /mesh\.userData\.visRadiusFactor=bodyAxes\?\.axesKm/,
    'moon builder sets visRadiusFactor (was planet-builder only)');
  assert.match(app, /solidBodies\.push\(\{obj:rec\.mesh,r:visRadius\(rec\.mesh\)/,
    'planet collision sphere clears the long axis');
});

test('synchronous triaxial moons keep the long axis on the parent', () => {
  /* Polish12 generalised the polish11 yaw lock to every synchronous
   * moon. Polish16 replaces the lock with the tabulated W series:
   * the triaxial long axis (+X, prime meridian) stays on the
   * parent line ON AVERAGE and rocks about it by the real
   * libration (Amalthea/Proteus/Phobos/Deimos included), with the
   * polar c-axis on the true pole. Numeric mean/amplitude proof
   * is in polish16-sync-libration-ut1.test.mjs. */
  const seg = app.slice(app.indexOf('moonRecs.forEach(function(mr){'),
    app.indexOf('var hp=keplerPos(HALLEY,d)'));
  assert.doesNotMatch(seg, /_spinX\.copy\(mr\.mesh\.position\)/,
    'sub-parent lock is gone (polish16 libration)');
  assert.match(seg, /spinBasisQuat\(poleAtDeg\(_mid2,d,null,ttSec\),mr\.spinQuat\)/,
    'triad pole at this epoch');
  assert.match(seg, /primeMeridianDeg\(_mid2,d,ttSec\)\*D2R/,
    'mesh spins on tabulated W: long axis = prime meridian');
  /* Basis math: X is the parent direction projected perpendicular to
   * the pole, so X . parentDir > 0 and X . Z = 0 for any geometry. */
  for (const [pos, pole] of [[[3, 1, 4], [0, 1, 0]], [[-2, 0.5, 5], [0.2, 0.9, -0.39]], [[0.1, -2, -7], [0.67, 0.43, 0.6]]]) {
    const pl = Math.hypot(...pole), Z = pole.map(v => v / pl);
    const l = Math.hypot(...pos), par = pos.map(v => -v / l);
    const dot = par.reduce((a, v, i) => a + v * Z[i], 0);
    let X = par.map((v, i) => v - dot * Z[i]);
    const xl = Math.hypot(...X); X = X.map(v => v / xl);
    assert.ok(Math.abs(X.reduce((a, v, i) => a + v * Z[i], 0)) < 1e-12, 'X perpendicular to pole');
    assert.ok(Math.abs(X.reduce((a, v, i) => a + v * par[i], 0) - Math.sqrt(1 - dot * dot)) < 1e-12,
      'long axis is the equatorial direction closest to the parent');
  }
});

test('observer + descent datum use the triaxial [a,c,b] frame', () => {
  const am = Observer.body('amalthea');
  assert.deepEqual(am.axesM, [125000, 64000, 73000], 'axesM [a,c,b], not [a,c,a]');
  assert.equal(am.reference, 'measured triaxial ellipsoid');
  assert.ok(Math.abs(Observer.radialRadius('amalthea', [0, 0, 1]) - 73000) < 1,
    'z radius is b=73 km, not a=125 km');
  assert.ok(Math.abs(Observer.radialRadius('haumea', [0, 0, 1]) - 852000) < 1);
  assert.ok(Math.abs(Observer.radialRadius('eris', [1, 2, 3]) - 1163000) < 1,
    'Eris sphere radius in every direction');
  /* Descent contact datum: synthetic flat DEM, equator at the
   * longitude whose dir() is -z, so r must be b, not a. */
  const dem = { width: 4, height: 2, heights: new Array(8).fill(0) };
  const surf = Descent.surface('amalthea', dem, 0, 90);
  assert.ok(surf, 'surface point computed');
  assert.ok(Math.abs(Math.hypot(...surf) - 73000) < 1,
    `descent datum radius ${Math.hypot(...surf)} = b axis`);
});

test('Haumea pole is the measured pole in observatory, destination and sky', () => {
  assert.match(app, /haumea:\{a0:282\.9,d0:-9\.7\}/,
    'Proudfoot et al. 2024 HST-only pole RA/Dec J2000 (in SPIN_POLE since polish12)');
  assert.match(app, /var HAUMEA_POLE=SPIN_POLE\.haumea/, 'single pole table, no drift');
  assert.match(app, /haumea:\{w0:0,rate:2206\.704\}/,
    'SURF_SPIN entry (polish14: pole from poleAtDeg, no a0/d0 copy to drift)');
  assert.ok(Math.abs(8640 / 3.915341 - 2206.704) < 0.01, 'rate = 8640/3.915341 h');
  const build = app.slice(app.indexOf('function buildBody'), app.indexOf('PLANETS.forEach'));
  assert.match(build, /spinBasisQuat\(poleAtDeg\(el\.id,simDays\(\)\),spinG\.quaternion\)/,
    'observatory spin axis aligned to the pole vector, not rotation.z tilt magnitude (polish13 triad, polish14 pole series)');
  assert.match(build, /mesh\.rotation\.z=0/, 'no double tilt on the mesh');
  assert.match(app, /rotH:3\.915,tilt:76\.8/, 'panel tilt = ecliptic tilt of the measured pole');
  /* Conversion check: RA/Dec -> ecliptic -> app [x, z_ecl, -y_ecl]
   * gives beta=13.2 deg, tilt 76.8 deg to ecliptic north, pole
   * mostly toward app +Z (nearly in the ecliptic plane). */
  const eps = 23.439281 * Math.PI / 180, a = 282.9 * Math.PI / 180, d = -9.7 * Math.PI / 180;
  const eq = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  const ye = eq[1] * Math.cos(eps) + eq[2] * Math.sin(eps);
  const ze = -eq[1] * Math.sin(eps) + eq[2] * Math.cos(eps);
  const appPole = [eq[0], ze, -ye];
  assert.ok(Math.abs(Math.hypot(...appPole) - 1) < 1e-12);
  assert.ok(Math.abs((90 - Math.asin(ze) * 180 / Math.PI) - 76.8) < 0.1, 'ecliptic tilt 76.8');
  assert.ok(appPole[2] > 0.94, 'pole lies nearly in the ecliptic plane (obliquity 87 deg to orbit)');
  assert.match(app, /spin pole \(RA 282\.9°, Dec −9\.7°/, 'panel states the measured pole');
});
