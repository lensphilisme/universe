/* Polish14 — pole nutation/precession series (alpha0/delta0), all bodies.
 * Polish12/13 fixed spin axes, rates and prime-meridian phase, but the
 * pole drawn at every epoch was the WGCCRE BASE coefficients. The base
 * is not the pole: Triton's true pole sits 20.9 deg from its base
 * (299.36, 41.17) and precesses about Neptune's pole with a ~688 yr
 * period; Miranda's 4.26 deg; Deimos 1.80; the Moon 1.56; Mimas 1.60;
 * Tethys 1.07; Phobos 1.06; Neptune/Proteus ~0.5; Europa 0.46;
 * Iapetus drifts 1.5 deg/century on its linear term. Mars's table
 * entry was the J2000-evaluated pole, right at J2000 only.
 * poleAtDeg(id,d) now evaluates the full WGCCRE 2015 alpha0/delta0
 * series (Moon: IAU 2009 ME series) and every view reads it:
 * surfBasis (canonical/destination/surface sky/physics omega), the
 * observatory spin groups (rewritten per frame), the synchronous-moon
 * frames and skyPoleApp. These tests execute the real poleAtDeg
 * extracted from app.js and check it against independent WGCCRE math. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const D2R = Math.PI / 180;
const S = x => Math.sin(x * D2R), C = x => Math.cos(x * D2R);

/* Execute the production tables + poleAtDeg, not a copy. */
const seg = app.slice(app.indexOf('var SPIN_POLE={'),
  app.indexOf('/* Pole (RA/Dec deg'));
const { poleAtDeg, SPIN_POLE, MOON_POLE, ttMinusClockSec } = new Function('D2R',
  seg + ';return {poleAtDeg,SPIN_POLE,MOON_POLE,ttMinusClockSec};')(D2R);
/* Polish16: d is the UTC clock; the WGCCRE series argument is TT. */
const Tof = d => (d + ttMinusClockSec(d) / 86400) / 36525;
const pole = (id, d) => poleAtDeg(id, d, [0, 0]);
const vec = ([a, d]) => [Math.cos(d * D2R) * Math.cos(a * D2R),
  Math.cos(d * D2R) * Math.sin(a * D2R), Math.sin(d * D2R)];
const sep = (p, q) => {
  const u = vec(p), v = vec(q);
  return Math.acos(Math.max(-1, Math.min(1,
    u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) / D2R;
};
const base = id => {
  const b = SPIN_POLE[id] || MOON_POLE[id] || SPIN_POLE.neptune;
  return [b.a0, b.d0];
};
const D2026 = 9846; /* 2026-12-16 12:00 UTC, days since J2000 */

test('Triton pole is the precessing series pole, not the base coefficients', () => {
  /* Independent WGCCRE 2015 Table 2 evaluation. */
  const expect = d => {
    const T = Tof(d), n = 177.85 + 52.316 * T; /* polish16 TT argument */
    return [299.36 - 32.35 * S(n) - 6.28 * S(2 * n) - 2.08 * S(3 * n)
      - 0.74 * S(4 * n) - 0.28 * S(5 * n) - 0.11 * S(6 * n)
      - 0.07 * S(7 * n) - 0.02 * S(8 * n) - 0.01 * S(9 * n),
    41.17 + 22.55 * C(n) + 2.10 * C(2 * n) + 0.55 * C(3 * n)
      + 0.16 * C(4 * n) + 0.05 * C(5 * n) + 0.02 * C(6 * n)
      + 0.01 * C(7 * n)];
  };
  for (const d of [0, D2026, -36525, 36525, 182625]) {
    const p = pole('triton', d), e = expect(d);
    assert.ok(Math.abs(p[0] - e[0]) < 1e-9 && Math.abs(p[1] - e[1]) < 1e-9,
      `triton d=${d}: ${p} vs WGCCRE ${e}`);
  }
  /* Headline numbers: 20.9 deg from the old drawn pole today, and the
   * pole keeps a constant 22.66 deg from Neptune's pole while it
   * precesses (688 yr period = 360/52.316 centuries). */
  assert.ok(Math.abs(sep(pole('triton', D2026), base('triton')) - 20.94) < 0.05,
    `Triton base error ${sep(pole('triton', D2026), base('triton')).toFixed(2)} deg`);
  for (const d of [-365250, 0, D2026, 36525, 182625])
    assert.ok(Math.abs(sep(pole('triton', d), pole('neptune', d)) - 22.66) < 0.05,
      `Triton-Neptune pole separation at d=${d}`);
  assert.ok(sep(pole('triton', 0), pole('triton', 36525)) > 15,
    'Triton pole actually moves (~21 deg/century along its cone)');
  assert.match(app, /precesses around Neptune’s pole once every ~688 years/,
    'panel teaches the precession');
});

test('every series body matches independent WGCCRE math at 2026', () => {
  const T = Tof(D2026); /* polish16 TT argument */
  const N = 357.85 + 52.316 * T;
  const expect = {
    mercury: [281.0103 - 0.0328 * T, 61.4155 - 0.0049 * T],
    mars: [317.269202 - 0.10927547 * T + 0.419057 * S(79.398797 + 0.5042615 * T),
      54.432516 - 0.05827105 * T + 1.591274 * C(166.325722 + 0.5042615 * T)],
    saturn: [40.589 - 0.036 * T, 83.537 - 0.004 * T],
    neptune: [299.36 + 0.70 * S(N), 43.46 - 0.51 * C(N)],
    proteus: [299.27 + 0.70 * S(N) - 0.05 * S(142.61 + 2824.6 * T),
      42.91 - 0.51 * C(N) - 0.04 * C(142.61 + 2824.6 * T)],
    miranda: [257.43 + 4.41 * S(102.23 - 2024.22 * T) - 0.04 * S(2 * (102.23 - 2024.22 * T)),
      -15.08 + 4.25 * C(102.23 - 2024.22 * T) - 0.02 * C(2 * (102.23 - 2024.22 * T))],
    mimas: [40.66 - 0.036 * T + 13.56 * S(177.40 - 36505.5 * T),
      83.52 - 0.004 * T - 1.53 * C(177.40 - 36505.5 * T)],
    tethys: [40.66 - 0.036 * T + 9.66 * S(300.00 - 7225.9 * T),
      83.52 - 0.004 * T - 1.09 * C(300.00 - 7225.9 * T)],
    europa: [268.08 - 0.009 * T + 1.086 * S(355.80 + 1191.3 * T)
      + 0.060 * S(119.90 + 262.1 * T) + 0.015 * S(229.80 + 64.3 * T)
      + 0.009 * S(352.25 + 2382.6 * T),
    64.51 + 0.003 * T + 0.468 * C(355.80 + 1191.3 * T)
      + 0.026 * C(119.90 + 262.1 * T) + 0.007 * C(229.80 + 64.3 * T)
      + 0.002 * C(352.25 + 2382.6 * T)],
    iapetus: [318.16 - 3.949 * T, 75.03 - 1.143 * T],
    enceladus: [40.66 - 0.036 * T, 83.52 - 0.004 * T],
    ariel: [257.43 + 0.29 * S(304.01 - 51.94 * T), -15.10 + 0.28 * C(304.01 - 51.94 * T)],
    oberon: [257.43 + 0.16 * S(259.14 - 504.81 * T), -15.10 + 0.16 * C(259.14 - 504.81 * T)],
  };
  for (const [id, e] of Object.entries(expect)) {
    const p = pole(id, D2026);
    /* Mars tolerance covers the <0.0004 deg terms omitted here. */
    const tol = id === 'mars' ? 0.001 : 1e-9;
    assert.ok(Math.abs(p[0] - e[0]) < tol && Math.abs(p[1] - e[1]) < tol,
      `${id}: ${p} vs WGCCRE ${e}`);
  }
  /* Base-coefficient errors that were being drawn, at 2026. */
  const errs = { miranda: 4.26, deimos: 1.81, moon: 1.57, mimas: 1.60,
    tethys: 1.07, phobos: 1.07, neptune: 0.51, proteus: 0.47,
    europa: 0.46, iapetus: 0.42, amalthea: 0.36, rhea: 0.35 };
  for (const [id, e] of Object.entries(errs))
    assert.ok(Math.abs(sep(pole(id, D2026), base(id)) - e) < 0.05,
      `${id} base error ${sep(pole(id, D2026), base(id)).toFixed(2)} ~ ${e}`);
});

test('Mars series base reproduces the old J2000 pole; Moon pole circles the ecliptic pole', () => {
  /* The old table entry (317.681, 52.886) was the series evaluated at
   * J2000 — the series must reproduce it there and move away after. */
  assert.ok(sep(pole('mars', 0), [317.681, 52.886]) < 0.001,
    `Mars J2000 pole ${pole('mars', 0)}`);
  assert.deepEqual(base('mars'), [317.269202, 54.432516],
    'table now holds the series base coefficients');
  assert.ok(Math.abs(sep(pole('mars', 36525), pole('mars', 0)) - 0.09) < 0.02,
    'Mars pole drifts ~0.09 deg/century from its J2000 position');
  /* Moon (IAU 2009 ME): pole stays ~1.54 deg from the ecliptic pole
   * (270, 66.560719) — Cassini state — and goes around it. */
  for (const d of [0, D2026, 36525, -36525])
    assert.ok(Math.abs(sep(pole('moon', d), [270, 66.560719]) - 1.54) < 0.05,
      `Moon-ecliptic pole separation at d=${d}: ${sep(pole('moon', d), [270, 66.560719]).toFixed(3)}`);
  assert.ok(sep(pole('moon', 0), pole('moon', D2026)) > 2,
    'Moon pole has moved >2 deg since J2000 (18.6 yr nodal precession)');
});

test('constant poles stay constant; placeholder follows Neptune; all ids finite', () => {
  /* Earth left this list in polish15: its pole is the IERS CIP. */
  for (const id of ['sun', 'venus', 'uranus', 'ceres', 'pluto',
    'haumea', 'makemake', 'eris', 'titan', 'charon'])
    assert.deepEqual(pole(id, D2026), pole(id, -100000),
      `${id} published pole is constant`);
  assert.deepEqual(pole('nereid', D2026), pole('neptune', D2026),
    'Nereid placeholder pole follows Neptune series pole');
  assert.ok(!MOON_POLE.nereid, 'still no invented Nereid pole entry');
  const ids = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter',
    'saturn', 'uranus', 'neptune', 'ceres', 'pluto', 'haumea',
    'makemake', 'eris', 'moon', 'phobos', 'deimos', 'io', 'europa',
    'ganymede', 'callisto', 'amalthea', 'mimas', 'enceladus', 'tethys',
    'dione', 'rhea', 'titan', 'iapetus', 'miranda', 'ariel', 'umbriel',
    'titania', 'oberon', 'proteus', 'triton', 'nereid', 'charon'];
  for (const id of ids)
    for (const d of [-365250, 0, D2026, 365250]) {
      const p = pole(id, d);
      assert.ok(p.every(Number.isFinite) && Math.abs(p[1]) <= 90,
        `${id} d=${d} pole finite: ${p}`);
    }
  /* Corrected base coefficients (Miranda/Oberon declinations were
   * swapped; Phobos/Deimos were rounded old-report values). */
  assert.deepEqual(base('miranda'), [257.43, -15.08]);
  assert.deepEqual(base('oberon'), [257.43, -15.10]);
  assert.deepEqual(base('phobos'), [317.67071657, 52.88627266]);
  assert.deepEqual(base('deimos'), [316.65705808, 53.50992033]);
  assert.deepEqual(base('jupiter'), [268.056595, 64.495303]);
});

test('one evaluator wired into every view; no base-as-pole consumer remains', () => {
  /* Canonical basis (destination, surface sky, physics omega). */
  assert.match(app, /var pp2=poleAtDeg\(id,d\),P2=surfPoleVec\(pp2\)/,
    'canonical pole + node from the series (sync moons included, polish16)');
  /* Observatory: spin triads and moon frames rewritten per frame. */
  assert.match(app, /spinBasisQuat\(poleAtDeg\(id,d,null,ttSec\),rec\.spinG\.quaternion\)/);
  assert.match(app, /spinBasisQuat\(poleAtDeg\(_mid2,d,null,ttSec\),mr\.spinQuat\)/, 'every moon triad pole (polish15/16)');
  assert.match(app, /_spinQ\.copy\(planetRecs\.mars\.spinG\.quaternion\)/,
    'rovers ride the live Mars triad');
  /* deep-local-83: skyPoleApp deleted (zero call sites). */
  assert.ok(!app.includes('function skyPoleApp('), 'dead skyPoleApp stays deleted');
  assert.match(app, /spinPoleAppVec\(poleAtDeg\(/,
    'pole consumers pass ms through poleAtDeg');
  /* No consumer reads the base tables as a pole any more, and the
   * SURF_SPIN/SURF_POLE pole copies are gone (single source). */
  assert.doesNotMatch(app, /spinBasisQuat\(SPIN_POLE|spinPoleAppVec\(MOON_POLE|surfPoleVec\(sp|SURF_MOON_POLE\[|SURF_POLE\[/);
  const surfSeg = app.slice(app.indexOf('var SURF_SPIN={'),
    app.indexOf('var SURF_NIGHT_BG='));
  assert.doesNotMatch(surfSeg, /a0:/, 'SURF_SPIN carries no pole copy');
  /* Per-frame path allocates nothing: caller-owned out arrays/quats. */
  assert.match(app, /function poleAtDeg\(id,d,out,ttSec\)\{/);
  assert.match(app, /function spinBasisQuat\(pole,out\)\{/);
  assert.match(app, /var _basisQ=new THREE\.Vector3\(\),_basisP=new THREE\.Vector3\(\),/,
    'basis temps are module-level');
});
