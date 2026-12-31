/* root303 realistic night splash lighting.
 * Owner correction 2026-12-29: "Dark ocean can't have moonlight
 * if the moon was not on the side... moonlight will be only if
 * we land on the moon night side". Root302 blanket floors
 * (skyFlat285 night .018/.028/.045, haze257 .016/.024/.038,
 * recovery emissive .55*(1-day)) lit every night splash as if
 * a full Moon were overhead. Law now: moonlight level =
 * phaseIllum x sin(Moon altitude at splash point) x night
 * factor; Moon below horizon / new Moon / daylight => exactly
 * 0. Only very faint airglow/starlight remains Moon-down. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-recovery.js');
const CE = (await import('../universe-continuous-earth.js')).default;
const R = globalThis.UniverseRecovery;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('root303 moon-up full Moon: level = illum x sinAlt at night', () => {
  const m = R.moonlight303({ daylight01: 0, sunDotUp: -0.5,
    moonDotUp: Math.sin(60 * Math.PI / 180), moonIllum: 1 });
  assert.ok(Math.abs(m.level - Math.sin(Math.PI / 3)) < 1e-12,
    'full Moon 60 deg up: ' + m.level);
  assert.ok(Math.abs(m.moonAltDeg - 60) < 1e-9);
  assert.ok(Math.abs(m.sunAltDeg + 30) < 1e-9);
  const overhead = R.moonlight303({ daylight01: 0,
    moonDotUp: 1, moonIllum: 1 });
  assert.equal(overhead.level, 1, 'full Moon overhead = max level');
});

test('root303 moon-up crescent: scaled by phase and altitude', () => {
  const crescent = R.moonlight303({ daylight01: 0,
    moonDotUp: 0.5, moonIllum: 0.15 });
  assert.ok(Math.abs(crescent.level - 0.075) < 1e-12,
    '15% crescent at 30 deg: ' + crescent.level);
  const lowFull = R.moonlight303({ daylight01: 0,
    moonDotUp: Math.sin(5 * Math.PI / 180), moonIllum: 1 });
  assert.ok(lowFull.level < 0.09,
    'full Moon just risen is dim, not overhead-bright: ' + lowFull.level);
  assert.ok(crescent.level < R.moonlight303({ daylight01: 0,
    moonDotUp: 0.5, moonIllum: 1 }).level);
});

test('root303 Moon below horizon: moonlight level exactly 0', () => {
  for (const sinAlt of [-0.001, -0.3, -1]) {
    const m = R.moonlight303({ daylight01: 0, sunDotUp: -0.5,
      moonDotUp: sinAlt, moonIllum: 1 });
    assert.equal(m.level, 0,
      'full Moon below horizon gives no moonlight, sinAlt=' + sinAlt);
    assert.ok(m.moonAltDeg < 0);
  }
  assert.equal(R.moonlight303({ daylight01: 0,
    moonDotUp: 0.9, moonIllum: 0 }).level, 0, 'new Moon up: 0');
  assert.equal(R.moonlight303({ daylight01: 0 }).level, 0,
    'unknown Moon state invents no light');
  assert.equal(R.moonlight303({}).level, 0,
    'unknown sun+Moon state invents no light');
});

test('root303 daylight unchanged: level 0, twilight partial', () => {
  assert.equal(R.moonlight303({ daylight01: 1, sunDotUp: 0.6,
    moonDotUp: 1, moonIllum: 1 }).level, 0,
    'daylight ocean keeps root285 behaviour, no moon term');
  const twi = R.moonlight303({ daylight01: 0.5,
    moonDotUp: 1, moonIllum: 1 });
  assert.ok(Math.abs(twi.level - 0.5) < 1e-12);
  /* sunDotUp-only producer (guidance law) agrees */
  assert.equal(R.moonlight303({ sunDotUp: 0.23,
    moonDotUp: 1, moonIllum: 1 }).level, 0, 'sunDotUp>=.23 full day');
  assert.ok(R.moonlight303({ sunDotUp: -0.12,
    moonDotUp: 1, moonIllum: 1 }).level === 1, 'sunDotUp<=-.12 full night');
});

test('root303 shader mirror law agrees (continuous-earth)', () => {
  assert.equal(CE.moonlight303(-0.5, -0.3, 1), 0, 'Moon down: 0');
  assert.equal(CE.moonlight303(-0.5, 0.9, 0), 0, 'new Moon: 0');
  assert.equal(CE.moonlight303(0.5, 1, 1), 0, 'daylight mu: 0');
  assert.ok(Math.abs(CE.moonlight303(-0.5, 0.5, 0.15) - 0.075) < 1e-12);
  assert.ok(Math.abs(CE.moonlight303(-0.5, 1, 1) - 1) < 1e-12);
  assert.equal(CE.moonlight303(NaN, 1, 1), 0);
});

test('root303 blanket floors removed, real terms in shader', () => {
  const ce = read('universe-continuous-earth.js');
  assert.doesNotMatch(ce, /skyFlat285=mix\(vec3\(\.018,\.028,\.045\)/,
    'root302 blanket night sky reflection gone');
  assert.doesNotMatch(ce, /haze257=mix\(vec3\(\.016,\.024,\.038\)/,
    'root302 blanket night haze gone');
  assert.doesNotMatch(ce, /vec3\(\.004,\.008,\.016\)\*nf168/,
    'root302 blanket earthshine floor gone');
  assert.match(ce, /float moonMu303=dot\(upW287,normalize\(uMoonW303\)\);/,
    'per-fragment Moon altitude from true Moon direction');
  assert.match(ce, /float moonAmt303=uMoonIllum303\*max\(moonMu303,0\.\);/,
    'phase x sinAlt, exactly 0 below horizon');
  assert.match(ce, /skyNight303=vec3\(\.004,\.006,\.010\)\+vec3\(\.030,\.042,\.065\)\*moonAmt303/,
    'night sky = faint airglow + moonlit sky only if Moon up');
  assert.match(ce, /hvM303=normalize\(normalize\(uMoonW303\)\+viewW287\)/,
    'moon glitter half-vector: path toward Moon azimuth only');
  assert.match(ce, /uMoonIllum303:\{value:0\}/,
    'no moonlight until app wires ephemeris');
  assert.match(ce, /state\.setMoon=/, 'setMoon beside setSun');
  /* root300 night checkerboard fix intact */
  assert.match(ce, /nFade299=1\.-\.94\*smoothstep\(6\.,20\.,nTexPx299\*nAlt300\)/);
  assert.match(ce, /earth-photo-root289\+303/, 'program cache key bumped');
  /* daylight sky/haze constants untouched */
  assert.match(ce, /skyFlat285=mix\(skyNight303,vec3\(\.05,\.13,\.42\),day285\)/);
  assert.match(ce, /vec3\(\.36,\.47,\.60\)\*\(1\.\+\.35\*fwd257\),day257\)/);
});

test('root303 recovery sea: emissive/spray by real moonlight', () => {
  const rec = read('universe-recovery.js');
  assert.doesNotMatch(rec, /emissiveIntensity=\.55\*\(1-_day302\)/,
    'root302 blanket water emissive gone');
  assert.match(rec,
    /emissiveIntensity=_ml303\.night\*\(\.02\+\.55\*_ml303\.level\)/,
    'faint airglow .02 + moonlight .55 x level; daylight exactly 0');
  assert.match(rec, /_spray303=_ml303\.day\+_ml303\.night\*\(\.05\+\.45\*_ml303\.level\)/,
    'foam/crown/droplets lit by sun/moon/airglow; daylight factor 1');
  assert.match(rec, /out\.moonlight303=\{sunAltDeg:/,
    'recovery report carries splash lighting state');
  assert.match(rec, /root\.__splashLight303\?\.moonDotUp/,
    'app ephemeris bridge fallback for Moon state');
});

test('root303 app wiring: ephemeris Moon, setMoon, recorder', () => {
  const app = read('app.js');
  assert.match(app, /function lcMoonLight303\(ms,up,deps\)/,
    'Moon state from flown ephemeris');
  assert.match(app, /moonIllum:_lwClamp\(\(1\+_lwDot\(toSun,toEarth\)\)\/2,0,1\)/,
    'phase illumination from Sun-Moon-Earth geometry');
  assert.match(app, /cont\.setMoon\?\.\(\{x:_ml303\.moonDir\[0\]/,
    'destination frame: Moon dir in sun frame, up=ship radial');
  assert.match(app, /L\.continuous\.setMoon\?\.\(dirYPTemp\(-_ml303\.moonAzDeg\*D2R/,
    'surface frame: Moon az/alt, same dirYP law as Sun');
  assert.match(app, /rs\.moonDotUp=_ml303\.moonDotUp;rs\.moonIllum=_ml303\.moonIllum;/,
    'standalone return snapshot carries Moon state');
  assert.match(app, /light303:\(function\(\)\{try\{var m=window\.__splashLight303/,
    'recorder light303 fields beside splash302');
  assert.match(app, /moonPhaseIllum:Math\.round\(m\.moonIllum\*1000\)\/1000/);
  assert.match(app, /moonlightLevel:Math\.round\(m\.moonlightLevel\*1000\)\/1000/);
});
