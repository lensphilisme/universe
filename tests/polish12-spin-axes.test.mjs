/* Polish12 — Makemake/Eris rotation + spin-axis audit of every body.
 * Makemake spun at the superseded 22.48 h with tilt 0; Eris at 25.9 h
 * with tilt 0 (it is tidally locked at 15.786 d). Neither had a
 * SURF_SPIN entry, so the surface-sky basis fell back to the celestial
 * pole at rate 0. Audit finds fixed here: every planet/dwarf used
 * rotation.z = tilt magnitude (pole azimuth wrong, Earth by ~33 deg);
 * the Sun spun at d*0.09 rad/day (69.8 d, no tilt); all moons spun at
 * a generic d*0.5 rad/day about ecliptic north (synchronous faces
 * tumbling, Uranian poles ~98 deg wrong); Nereid was listed
 * synchronous (it spins in 11.594 h, pole unknown); Amalthea had no
 * IAU pole entry; canonical Sun orientation used the same d*0.09;
 * physics omega was supplied only for planets/Titan/Pluto. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

/* Parse a {id:{a0:..,d0:..}} pole table out of app.js source. */
function poleTable(name) {
  const seg = app.slice(app.indexOf(`var ${name}={`), app.indexOf('};', app.indexOf(`var ${name}={`)));
  const out = {};
  for (const m of seg.matchAll(/(\w+):\{a0:(-?[\d.]+),d0:(-?[\d.]+)\}/g))
    out[m[1]] = { a0: +m[2], d0: +m[3] };
  return out;
}
const SPIN = poleTable('SPIN_POLE');
const MOONP = poleTable('MOON_POLE');
/* Catalogue rotH per planet/dwarf id. */
const ROT = {};
for (const m of app.matchAll(/\{id:'(\w+)',name:'[^']+',a:[\d.]+,e:[\d.]+,I:-?[\d.]+,L:-?[\d.]+,lp:-?[\d.]+,om:-?[\d.]+,period:[\d.]+,(?:rates:\[[^\]]+\],)?(?:t2:\[[^\]]+\],)?rotH:(-?[\d.]+)/g)) /* polish18/19/20: Standish rates + Table 2a/2b fields */
  ROT[m[1]] = +m[2];
/* SURF_SPIN rates per id. */
const RATE = {};
const surfSeg = app.slice(app.indexOf('var SURF_SPIN={'), app.indexOf('var SURF_NIGHT_BG=')); /* polish14: SURF_POLE copies deleted */
for (const m of surfSeg.matchAll(/(\w+):\{[^}]*rate:(-?[\d.]+)[,}]/g)) RATE[m[1]] = +m[2]; /* polish16: sync entries carry w0/rate/sync */
const SYNC = [...surfSeg.matchAll(/(\w+):\{[^}]*sync:'(\w+)'\}/g)].map(m => m[1]);

function eclTilt({ a0, d0 }) {
  const eps = 23.439281 * Math.PI / 180, a = a0 * Math.PI / 180, d = d0 * Math.PI / 180;
  const ey = Math.cos(d) * Math.sin(a), ez = Math.sin(d);
  const ze = -ey * Math.sin(eps) + ez * Math.cos(eps);
  return Math.acos(Math.max(-1, Math.min(1, ze))) * 180 / Math.PI;
}

test('Makemake: 22.8266 h double-peaked period, pole honestly unmeasured', () => {
  assert.equal(ROT.makemake, 22.8266, 'Hromakina et al. 2019, not the old 22.48 h');
  assert.ok(Math.abs(RATE.makemake - 8640 / 22.8266) < 0.01, 'SURF_SPIN rate = 8640/rotH');
  assert.match(app, /11\.41 h single-peak alias/, 'panel discloses the alias ambiguity');
  /* Placeholder pole is exactly ecliptic north — disclosed, not invented. */
  assert.ok(eclTilt(SPIN.makemake) < 0.01, 'placeholder axis is ecliptic north');
  assert.match(app, /placeholder axis shown/, 'panel labels the placeholder');
  assert.match(app, /63–87° to ecliptic if aligned with MK2/, 'panel states the real constraint');
  assert.doesNotMatch(app, /makemake.*measured pole/i, 'no measured pole is claimed');
});

test('Eris: synchronous 15.786 d rotation, assumed Dysnomia-orbit pole', () => {
  assert.ok(Math.abs(ROT.eris / 24 - 15.785899) < 1e-6,
    'rotH = Dysnomia orbital period in hours (tidally locked)');
  assert.ok(Math.abs(RATE.eris - 360 / 15.785899) < 0.001, 'SURF_SPIN rate synchronous');
  assert.deepEqual(SPIN.eris, { a0: 36.17, d0: 44.51 },
    'assumed pole = Dysnomia orbit pole (Holler et al. 2021)');
  assert.ok(Math.abs(eclTilt(SPIN.eris) - 61.59) < 0.05, '61.59 deg to ecliptic');
  assert.match(app, /tidally locked to it: one rotation takes 15\.786 days/);
  assert.match(app, /rotLabel:'15\.786 days \(synchronous with Dysnomia\)'/);
  assert.doesNotMatch(app, /rotH:25\.9/, 'the old ~26 h day is gone');
});

test('every registered body has a pole and a SURF_SPIN entry', () => {
  const planets = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  const dwarfs = ['ceres', 'pluto', 'haumea', 'makemake', 'eris'];
  for (const id of ['sun', ...planets, ...dwarfs]) {
    assert.ok(SPIN[id], `${id} in SPIN_POLE`);
    assert.ok(RATE[id] !== undefined || id === 'earth', `${id} has a SURF_SPIN rate (Earth: IERS CIP/GAST)`);
  }
  const moons = ['moon', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto', 'amalthea',
    'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus',
    'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'proteus', 'triton', 'nereid', 'charon'];
  for (const id of moons) {
    if (id !== 'nereid') assert.ok(MOONP[id], `${id} in MOON_POLE`);
    assert.ok(SYNC.includes(id) || RATE[id] !== undefined, `${id} in SURF_SPIN`);
  }
  assert.ok(!MOONP.nereid, 'Nereid pole unknown — no invented entry');
  assert.deepEqual(MOONP.amalthea, { a0: 268.05, d0: 64.49 }, 'Amalthea IAU pole (was Jupiter fallback)');
  assert.equal(SYNC.length, 22, '22 synchronous moons carry tabulated W (polish16 libration); Nereid spins free, the Moon carries its W series (polish15)');
  assert.ok(!SYNC.includes('nereid') && !SYNC.includes('moon'), 'Nereid/Moon are not in the sync table');
  assert.ok(Math.abs(RATE.moon - 13.17635815) < 1e-9, 'Moon IAU W rate');
  assert.ok(Math.abs(RATE.nereid - 8640 / 11.594) < 0.01, 'Nereid 11.594 h (Kiss et al. 2016)');
});

test('pole vectors give the known ecliptic tilts', () => {
  const known = { sun: 7.25, earth: 23.44, jupiter: 2.22, saturn: 28.05, uranus: 82.28,
    neptune: 28.03, ceres: 8.45, pluto: 112.82, haumea: 76.84, eris: 61.59 }; /* pluto: IAU positive pole since polish13 (was 64.4, the pre-2006 north pole) */
  for (const [id, tilt] of Object.entries(known))
    assert.ok(Math.abs(eclTilt(SPIN[id]) - tilt) < 0.1,
      `${id} ecliptic tilt ${eclTilt(SPIN[id]).toFixed(2)} ~ ${tilt}`);
});

test('catalogue period and SURF_SPIN rate agree (documented exceptions only)', () => {
  for (const [id, rotH] of Object.entries(ROT)) {
    if (id === 'earth') continue; /* CIP/GAST basis */
    const implied = 8640 / RATE[id];
    const rel = Math.abs(implied - rotH) / Math.abs(rotH);
    if (id === 'neptune') {
      /* IAU longitude rate implies 15.966 h vs the 16.11 h magnetic
       * period — kept for map registration, documented in polish12. */
      assert.ok(rel > 0.005 && rel < 0.02, `neptune known IAU/catalogue offset ${(rel * 100).toFixed(2)}%`);
    } else {
      assert.ok(rel < 0.002, `${id}: rate implies ${implied.toFixed(4)} h vs catalogue ${rotH} h`);
    }
  }
});

test('Mercury catalogue period is the sidereal spin, not the solar day', () => {
  /* Audit find: rotH was 4222.6 h — Mercury's 176-day SOLAR day — so
   * the globe spun 3x too slowly while SURF_SPIN used the sidereal
   * 58.65 d. Sidereal rotation is 1407.51 h (3:2 spin-orbit). */
  assert.equal(ROT.mercury, 1407.51);
  assert.match(app, /rotLabel:'58\.65 days sidereal \(solar day 176 days\)'/);
});

test('observatory spin uses true poles; generic spins are gone', () => {
  const build = app.slice(app.indexOf('function buildBody'), app.indexOf('PLANETS.forEach'));
  assert.match(build, /spinBasisQuat\(poleAtDeg\(el\.id,simDays\(\)\),spinG\.quaternion\)/,
    'every planet/dwarf spin group aligned to its pole vector (polish13 triad, polish14 pole series)');
  assert.match(build, /spinG\.add\(mesh\); tiltG\.add\(spinG\)/,
    'spin subgroup inside tiltG — moon holders are not rotated with the globe');
  assert.doesNotMatch(app, /mesh\.rotation\.z=el\.tilt/, 'no tilt-magnitude Euler pole remains');
  assert.match(app, /sun\.rotation\.y=primeMeridianDeg\('sun',d,ttSec\)\*D2R/,
    'Sun at Carrington W (84.176 + 14.1844d; polish13 registered the phase)');
  assert.doesNotMatch(app, /sun\.rotation\.y=d\*0\.09/, 'Sun 69.8 d spin gone');
  assert.doesNotMatch(app, /mr\.mesh\.rotation\.y=d\*/, 'generic moon spin gone');
  assert.match(app, /poleApp:spinPoleAppVec\(poleAtDeg\(_mid,simDays\(\)\)\)/,
    'moon pole stored at build from the series (Nereid: Neptune placeholder, polish14)');
  /* Canonical orientation + physics omega use the same registry. */
  assert.doesNotMatch(app, /id==='sun'\)return new THREE\.Quaternion\(\)\.setFromEuler/,
    'canonical Sun no longer Euler d*0.09');
  assert.match(app, /if\(SURF_SPIN\[id\]\|\|id==='earth'\)\s*point\.omega=canonicalBodyOmegaInto\(id,ms,slot\.omega\)/,
    'omega for every spin-registered body');
  /* Diagnostics derive from the canonical basis, not the old model. */
  assert.match(app, /function skySubPoint\(observerId,target,ms,extraSpin\)\{\n var basis=/);
  /* deep-local-83: skyPoleApp deleted (zero call sites); consumers
   * evaluate spinPoleAppVec(poleAtDeg(...)) directly at ms. */
  assert.ok(!app.includes('function skyPoleApp('), 'dead skyPoleApp stays deleted');
  assert.match(app, /spinPoleAppVec\(poleAtDeg\(/,
    'pole series evaluated at ms via spinPoleAppVec(poleAtDeg(...))');
});
