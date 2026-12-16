/* Polish13 — prime-meridian phase / IAU W audit, all bodies.
 * The observatory/sim spin was catalogue phase (rotation.y =
 * d*24/rotH, zero at J2000) inside a minimal-rotation Y->pole
 * group whose azimuth about the pole is arbitrary, while the
 * destination view and surface sky used the canonical IAU basis
 * (pole + W). At 2026-12-16 the faces differed by up to 163 deg
 * (Uranus; Earth 75, Mars 150, Venus 162, Ceres 159). The spin
 * group basis is now the IAU (Q, P, Q x P) triad and rotation.y
 * is W itself (primeMeridianDeg), so every view shows one face.
 * W-table finds: Pluto/Charon were the pre-2006 north-pole system
 * (map upside down); Mercury/Mars/Ceres W0 were superseded values;
 * Titan's pole was superseded; Earth clouds lapped the continents
 * at 198 deg/day; the Mars rovers sat at fixed inertial offsets
 * while Mars rotated out from under them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const D2R = Math.PI / 180, EPS = 23.439281 * D2R;
const CEPS = Math.cos(EPS), SEPS = Math.sin(EPS);

function poleTable(name) {
  const seg = app.slice(app.indexOf(`var ${name}={`), app.indexOf('};', app.indexOf(`var ${name}={`)));
  const out = {};
  for (const m of seg.matchAll(/(\w+):\{a0:(-?[\d.]+),d0:(-?[\d.]+)\}/g))
    out[m[1]] = { a0: +m[2], d0: +m[3] };
  return out;
}
const SPIN = poleTable('SPIN_POLE');
const MOONP = poleTable('MOON_POLE');
const surfSeg = app.slice(app.indexOf('var SURF_SPIN={'), app.indexOf('var SURF_NIGHT_BG=')); /* polish14: SURF_POLE copies deleted */
const W = {};
for (const m of surfSeg.matchAll(/(\w+):\{[^}]*w0:(-?[\d.]+),rate:(-?[\d.]+)[,}]/g)) /* polish16: sync entries append ,sync:'parent' */
  W[m[1]] = { w0: +m[2], rate: +m[3] };
const SYNC = [...surfSeg.matchAll(/(\w+):\{[^}]*sync:'(\w+)'\}/g)].map(m => m[1]);

/* Independent frame math (not copied from app.js helpers):
 * equatorial -> app [x, z_ecl, -y_ecl]. */
const eq2app = v => [v[0], -v[1] * SEPS + v[2] * CEPS, -v[1] * CEPS - v[2] * SEPS];
const poleEq = ({ a0, d0 }) => {
  const a = a0 * D2R, d = d0 * D2R;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* W(d) replicated from the WGCCRE 2015 expressions. */
function primeMeridianDeg(id, d) {
  if (id === 'earth') {
    const T = d / 36525;
    let g = (280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T ** 3 / 38710000) % 360;
    if (g < 0) g += 360;
    return g - 90;
  }
  const sp = W[id]; if (!sp) return 0;
  let w = sp.w0 + sp.rate * d; const T = d / 36525;
  if (id === 'mercury')
    w += 0.01067257 * Math.sin((174.7910857 + 4.092335 * d) * D2R)
       - 0.00112309 * Math.sin((349.5821714 + 8.184670 * d) * D2R)
       - 0.00011040 * Math.sin((164.3732571 + 12.277005 * d) * D2R)
       - 0.00002539 * Math.sin((339.1643429 + 16.369340 * d) * D2R)
       - 0.00000571 * Math.sin((153.9554286 + 20.461675 * d) * D2R);
  else if (id === 'mars') w += 0.584542 * Math.sin((95.391654 + 0.5042615 * T) * D2R);
  else if (id === 'neptune') w -= 0.48 * Math.sin((357.85 + 52.316 * T) * D2R);
  return ((w % 360) + 360) % 360;
}

test('W table matches WGCCRE 2015 (superseded values gone)', () => {
  const expect = {
    sun: [84.176, 14.1844], mercury: [329.5988, 6.1385108],
    venus: [160.2, -1.4813688], mars: [176.049863, 350.891982443297],
    jupiter: [284.95, 870.536], saturn: [38.90, 810.7939024],
    uranus: [203.81, -501.1600928], neptune: [249.978, 541.1397757],
    ceres: [170.309, 952.1532635], pluto: [304.20, 56.3625225], /* polish16: 302.695 + 1.51 Charon phase calibration */
    moon: [38.3213, 13.17635815], /* polish15: IAU 2009 ME, libration */
  };
  for (const [id, [w0, rate]] of Object.entries(expect))
    assert.deepEqual(W[id], { w0, rate }, `${id} W = ${w0} + ${rate}d`);
  /* Conventional-phase bodies stay honestly conventional. */
  for (const id of ['haumea', 'makemake', 'eris', 'nereid'])
    assert.equal(W[id].w0, 0, `${id} w0 conventional (no surface/face to register)`);
  assert.doesNotMatch(app, /w0:176\.901|w0:329\.55,|w0:170\.65|w0:236\.77/,
    'superseded W0 values are gone from the table');
  /* Periodic terms are in the one shared function. */
  assert.match(app, /function primeMeridianDeg\(id,d,ttSec\)\{/);
  assert.match(app, /0\.01067257\*Math\.sin\(\(174\.7910857\+4\.092335\*dTT\)\*D2R\)/, /* polish16: W argument is TT */
    'Mercury libration series');
  assert.match(app, /0\.584542\*Math\.sin\(\(95\.391654\+0\.5042615\*T\)\*D2R\)/,
    'Mars dominant nutation term');
  assert.match(app, /w-=0\.48\*Math\.sin\(\(357\.85\+52\.316\*T\)\*D2R\)/,
    'Neptune -0.48 sin N term');
  /* Mars effective W at J2000 is 176.632, not the base 176.050
   * (folding the nutation term) and not the old 176.901. */
  assert.ok(Math.abs(primeMeridianDeg('mars', 0) - 176.632) < 0.001,
    `Mars W(J2000) = ${primeMeridianDeg('mars', 0).toFixed(3)}`);
  assert.ok(Math.abs(primeMeridianDeg('neptune', 0) - (249.978 + 0.018)) < 0.001,
    'Neptune W(J2000) includes -0.48 sin N');
});

test('observatory spin basis + rotation.y=W equals the canonical basis, every body', () => {
  const bodies = { ...SPIN, nereid: SPIN.neptune };
  for (const [id, pole] of Object.entries(bodies)) {
    const P = eq2app(poleEq(pole));
    const Q = eq2app([-Math.sin(pole.a0 * D2R), Math.cos(pole.a0 * D2R), 0]);
    const QxP = cross(Q, P), PxQ = cross(P, Q);
    for (const d of [0, 9846, -5000.25]) {
      const w = primeMeridianDeg(id, d) * D2R, cw = Math.cos(w), sw = Math.sin(w);
      /* Observatory: spin-group columns (Q, P, QxP) x Ry(W); mesh
       * local X/Y/Z map to these world columns. */
      const obsX = Q.map((q, i) => q * cw - QxP[i] * sw);
      const obsY = P;
      const obsZ = Q.map((q, i) => q * sw + QxP[i] * cw);
      /* Canonical (surfBasis + makeBasis(X, Z, -Y)): */
      const canX = Q.map((q, i) => q * cw + PxQ[i] * sw);
      const canY = cross(P, canX); /* basis Y = 90 deg east */
      const canZ = canY.map(v => -v);
      for (let i = 0; i < 3; i++) {
        assert.ok(Math.abs(obsX[i] - canX[i]) < 1e-12, `${id} d=${d} prime meridian column`);
        assert.ok(Math.abs(obsY[i] - P[i]) < 1e-12, `${id} d=${d} pole column`);
        assert.ok(Math.abs(obsZ[i] - canZ[i]) < 1e-12, `${id} d=${d} east column`);
      }
      /* Prime meridian is on the equator, east is 90 deg from it. */
      assert.ok(Math.abs(dot(canX, P)) < 1e-12, `${id} X perpendicular to pole`);
      assert.ok(Math.abs(dot(canX, canY)) < 1e-12, `${id} Y perpendicular to X`);
    }
  }
  /* Wiring: every view reads the same function/triad. */
  assert.match(app, /spinBasisQuat\(poleAtDeg\(el\.id,simDays\(\)\),spinG\.quaternion\)/);
  assert.match(app, /spinBasisQuat\(poleAtDeg\(id,d,null,ttSec\),rec\.spinG\.quaternion\)/,
    'polish14: triad rewritten per frame from the pole series');
  assert.match(app, /spinBasisQuat\(poleAtDeg\('sun',simDays\(\)\),sunG\.quaternion\)/);
  assert.match(app, /rec\.mesh\.rotation\.y=primeMeridianDeg\(id,d,ttSec\)\*D2R/);
  assert.match(app, /sun\.rotation\.y=primeMeridianDeg\('sun',d,ttSec\)\*D2R/);
  assert.match(app, /mr\.mesh\.quaternion\.copy\(mr\.spinQuat\)\.multiply\(_spinQ2\.setFromAxisAngle\(_YAXIS,primeMeridianDeg\(_mid2,d,ttSec\)\*D2R\)\)/, 'Nereid+Moon triad+W (polish15)');
  assert.match(app, /W=primeMeridianDeg\(id,d\)\*D2R/, 'surfBasis uses the same W');
  assert.doesNotMatch(app, /mesh\.rotation\.y=\(d\*24\//,
    'catalogue-phase observatory spin is gone');
  assert.doesNotMatch(app, /setFromUnitVectors\(new THREE\.Vector3\(0,1,0\),new THREE\.Vector3\(\.\.\.spinPoleAppVec/,
    'arbitrary-azimuth minimal rotation is gone');
});

test('Earth phase is CIP/GAST-registered (polish15, was GMST-90)', () => {
  /* Numeric frame proof lives in polish15-earth-moon.test.mjs;
   * here pin that the J2000-pole GMST phase is gone. GMST itself
   * (local replication above) is still 280.4606 deg at J2000. */
  assert.match(app, /if\(id==='earth'\)\{var ef=earthFrameEq\(d\),al=Math\.atan2/);
  assert.doesNotMatch(app, /surfGMST\(J2000\+d\*86400000\)\/D2R-90/);
  assert.ok(Math.abs(primeMeridianDeg('earth', 0) + 90 - 280.4606) < 0.001,
    'GMST at J2000 unchanged as an intermediate');
});

test('Pluto/Charon use the IAU positive pole; Sputnik is on the anti-Charon face', () => {
  assert.deepEqual(SPIN.pluto, { a0: 132.993, d0: -6.163 });
  assert.deepEqual(MOONP.charon, { a0: 132.993, d0: -6.163 });
  assert.ok(W.pluto.rate > 0, 'positive-pole W rate is positive');
  /* Old pole was 177.1 deg away — the map was upside down. */
  const old = poleEq({ a0: 313.02, d0: 9.09 }), now = poleEq(SPIN.pluto);
  const sep = Math.acos(Math.max(-1, Math.min(1, dot(old, now)))) / D2R;
  assert.ok(sep > 177 && sep < 177.2, `pole moved ${sep.toFixed(2)} deg`);
  /* Obliquity to Pluto's orbit (I 17.16, node 110.299) is
   * 119.5 deg with the positive pole (the old panel 122.5 deg
   * belonged to the superseded pole). */
  const om = 110.299 * D2R, inc = 17.16 * D2R;
  const nEcl = [Math.sin(inc) * Math.sin(om), -Math.sin(inc) * Math.cos(om), Math.cos(inc)];
  const pEcl = (() => { const v = poleEq(SPIN.pluto);
    return [v[0], v[1] * CEPS + v[2] * SEPS, -v[1] * SEPS + v[2] * CEPS]; })();
  const obl = Math.acos(Math.max(-1, Math.min(1, dot(nEcl, pEcl)))) / D2R;
  assert.ok(Math.abs(obl - 119.51) < 0.2, `obliquity ${obl.toFixed(2)} ~ 119.51`);
  assert.match(app, /rotLabel:'6\.387 days \(retrograde to orbit; IAU positive-pole system\)'/);
  assert.match(app, /prime meridian is the mean sub-Charon meridian, so Sputnik Planitia sits near longitude 180°/);
  assert.match(app, /pluto:\{lat:20,lon:180,note:'Sputnik Planitia \(approx\)'\}/,
    'site stays lat +20 lon 180 — now in the frame where that is Sputnik');
});

test('Titan pole is the WGCCRE 2015 value', () => {
  assert.deepEqual(MOONP.titan, { a0: 39.4827, d0: 83.4279 });
  assert.doesNotMatch(app, /titan:\{a0:36\.41,d0:83\.94\}/);
});

test('sync moons: prime meridian is the mean sub-parent meridian by definition', () => {
  /* Polish16: the 22 synchronous moons spin on tabulated WGCCRE W
   * (phase-calibrated w0) in the triad, so libration about the
   * mean sub-parent meridian is real; the sub-parent lock that
   * pinned longitude to exactly 0 is gone from both views. */
  assert.equal(SYNC.length, 22, '22 synchronous moons carry tabulated W (Moon: W series since polish15)');
  assert.match(app, /0 deg meridian is by\s*\n?\s*definition the mean sub-parent meridian/);
  assert.doesNotMatch(app, /_spinX\.copy\(mr\.mesh\.position\)/,
    'observatory sub-parent lock is gone');
  assert.doesNotMatch(app, /var X=s3norm\(s3sub\(upar/,
    'canonical sub-parent lock is gone');
  assert.match(app, /spinBasisQuat\(poleAtDeg\(_mid2,d,null,ttSec\),mr\.spinQuat\)/);
  assert.match(app, /primeMeridianDeg\(_mid2,d,ttSec\)\*D2R/);
});

test('Earth clouds ride locked to the surface (no 198 deg/day lap)', () => {
  assert.match(app, /if\(rec\.clouds\)rec\.clouds\.rotation\.y=0/);
  assert.doesNotMatch(app, /clouds\.rotation\.y=\(d\*24\/rec\.el\.rotH\)\*0\.55/);
});

test('Mars rovers ride the rotating surface at Jezero/Gale', () => {
  assert.match(app, /\{id:'perseverance',name:'Perseverance rover',kind:'mars',lat:18\.4447,lon:77\.4508/);
  assert.match(app, /\{id:'curiosity',name:'Curiosity rover',kind:'mars',lat:-4\.6,lon:137\.4/);
  assert.doesNotMatch(app, /kind:'mars',off:\[/, 'fixed inertial rover offsets are gone');
  assert.match(app, /_spinQ\.copy\(planetRecs\.mars\.spinG\.quaternion\)\.multiply\(_spinQ2\.setFromAxisAngle\(_YAXIS,primeMeridianDeg\('mars',d,ttSec\)\*D2R\)\)/,
    'rendered rover attitude is Mars canonical orientation (polish14: live triad)');
  assert.match(app, /UniverseObserver\.bodyFixedDirection\(cr\.lat,cr\.lon\)\)\s*\n?\s*\.applyQuaternion\(canonicalBodyOrientation\('mars',ms\)\)/,
    'physical rover point rotates with Mars too');
  /* Jezero/Gale longitude separation is real (~60 deg). */
  assert.ok(Math.abs(137.4 - 77.4508 - 59.95) < 0.01);
});
