// Polish28 — sky/Sun/star realism: production maths in universe-env.js,
// wired in app.js. Headless proof only; no device claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import '../universe-env.js';

const E = globalThis.UniverseEnv;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const AU = 149597870.7;
const near = (a, b, tol, msg) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} +/- ${tol}`);

test('Sun angular diameter is true at each body distance', () => {
  const cases = [
    ['Mercury', 0.387, 1.377], ['Venus', 0.723, 0.737],
    ['Earth', 1, 0.533], ['Mars', 1.524, 0.350],
    ['Jupiter', 5.203, 0.102], ['Saturn', 9.537, 0.056],
    ['Uranus', 19.19, 0.028], ['Neptune', 30.07, 0.018],
    ['Pluto', 39.48, 0.0135],
  ];
  for (const [name, au, deg] of cases)
    near(E.sunAngularDiameterDeg(au * AU), deg, 0.002, name);
  // Production disc code uses the IAU nominal radius, asin form.
  assert.match(app, /2\*Math\.asin\(Math\.min\(1,695700\/Math\.max\(1,sunDist\)\)\)/);
  assert.ok(!app.includes('696000'), 'old 696,000 km radius gone');
});

test('limb darkening: centre 1, limb dimmer and redder', () => {
  assert.deepEqual(E.limbDarkeningRgb(1), [1, 1, 1]);
  const limb = E.limbDarkeningRgb(0);
  near(limb[0], 0.45, 1e-9, 'red limb');
  near(limb[1], 0.37, 1e-9, 'green limb');
  near(limb[2], 0.25, 1e-9, 'blue limb');
  assert.ok(limb[0] > limb[1] && limb[1] > limb[2], 'limb is redder');
  // Monotonic in mu, and the shader carries the same coefficients.
  assert.ok(E.limbDarkening(0.5, 1) > limb[1] && E.limbDarkening(0.5, 1) < 1);
  assert.match(app, /1\.0-0\.25\*x-0\.30\*x\*x,1\.0-0\.28\*x-0\.35\*x\*x,1\.0-0\.34\*x-0\.41\*x\*x/);
  assert.ok(!/sunGlow\.scale\.setScalar\(15\+Math\.sin/.test(app),
    'glare no longer pulses');
});

test('Pogson scale and display shoulder', () => {
  near(E.pogsonFlux(0) / E.pogsonFlux(5), 100, 1e-9, '5 mag = 100x');
  near(E.pogsonFlux(-1.44) / E.pogsonFlux(6.5), 1500, 5, 'Sirius to limit');
  const ratio = E.starDisplayBrightness(-1.44) / E.starDisplayBrightness(6.5);
  near(ratio, 19, 1.5, 'displayed ratio (was 7.7)');
  assert.ok(E.starDisplayBrightness(6.5) >= 0.09, 'faint end still visible');
  assert.match(app, /UniverseEnv\.starDisplayBrightness\(mag\)/);
});

test('B-V colour from temperature, no clamp at 2.0', () => {
  near(E.bvTemperatureK(0.65), 5778, 250, 'Sun-like B-V');
  assert.ok(E.bvTemperatureK(-0.3) > 12000, 'blue star hot');
  assert.ok(E.bvTemperatureK(3.33) < 2800, 'catalogue reddest is cool');
  const blue = E.bvToRgb(-0.3), sun = E.bvToRgb(0.65), red = E.bvToRgb(3.33);
  assert.ok(blue[2] >= blue[0], 'blue star blue-dominant');
  assert.ok(sun[0] >= sun[1] && sun[1] >= sun[2] && sun[2] > 0.8, 'Sun near white');
  assert.ok(red[0] === 1 && red[2] < 0.25, 'deep red, not clamped orange');
  assert.ok(!app.includes('0xff8a66'), 'painted B-V stops deleted');
});

test('twilight limiting magnitude: bright stars first', () => {
  near(E.limitingMagnitude(0, 'earth'), -2, 1e-9, 'sunset: no stars');
  near(E.limitingMagnitude(-6, 'earth'), 1.16, 0.3, 'civil end');
  near(E.limitingMagnitude(-12, 'earth'), 3.9, 0.4, 'nautical end');
  near(E.limitingMagnitude(-18, 'earth'), 6.5, 1e-9, 'astronomical end');
  assert.ok(E.limitingMagnitude(-18, 'mars') < 6.5, 'Mars dust twilight longer');
  near(E.limitingMagnitude(-20, 'mars'), 6.5, 1e-9, 'Mars full dark -20');
  // At civil twilight Sirius shows, mag 6.5 does not.
  const mLim = E.limitingMagnitude(-6, 'earth');
  assert.ok(E.starVisibility(-1.44, mLim) > 0.95);
  assert.equal(E.starVisibility(6.5, mLim), 0);
  // Airless noon: no catalogue stars against sunlit ground; full at -10.
  assert.ok(E.starVisibility(-1.44, E.limitingMagnitude(45, 'airless')) < 0.05);
  near(E.limitingMagnitude(-10, 'airless'), 6.5, 1e-9, 'airless full');
  assert.match(app, /UniverseEnv\.limitingMagnitude\(opts\.sunAltDeg,opts\.kind\)/);
  assert.match(app, /kind=cfg\.sky===0x01020a\?'airless'/);
});

test('extinction tint: Sun reddens, zenith stays blue and darkens', () => {
  const noon = E.skyTintFactors(50, 'earth');
  assert.deepEqual(noon.sun, [1, 1, 1]);
  const low = E.skyTintFactors(2, 'earth');
  assert.ok(low.sun[0] === 1 && low.sun[1] < 0.35 && low.sun[2] < 0.05,
    'disc deep orange at 2 deg');
  assert.ok(low.sunBrightness < 0.35, 'beam dimmed');
  assert.ok(low.zen[2] > 0.35 && low.zen[2] < low.zen[0],
    'zenith darkens but is not extinguished like the beam');
  const t5 = E.sunTransmittanceRgb(5, 'earth');
  assert.ok(t5[0] > t5[1] && t5[1] > t5[2], 'blue extinguished first');
  assert.deepEqual(E.sunTransmittanceRgb(-1, 'earth'), [0, 0, 0]);
  assert.match(app, /UniverseEnv\.skyTintFactors\(aa\.altDeg,cfg\.id\)/);
  assert.match(app, /sunMat\.color\.setRGB\(1,1,1\)/, 'tint restored on exit');
});

test('phase brightness: Lambert + opposition surge', () => {
  near(E.lambertPhase(0), 1, 1e-12, 'full');
  near(E.lambertPhase(90), 1 / Math.PI, 1e-12, 'quarter');
  near(E.lambertPhase(180), 0, 1e-12, 'new');
  near(E.oppositionSurge(0, 1.6), 2.6, 1e-12, 'surge at opposition');
  assert.ok(E.oppositionSurge(90, 1.6) < 1.12, 'surge gone by quarter');
  const ratio = E.phaseBrightness(0, 1.6) / E.phaseBrightness(90, 1.6);
  near(ratio, 7.4, 0.3, 'Moon full/quarter (Lambert 3.14, measured ~11)');
  assert.equal(E.oppositionSurge(0, 0), 1, 'atmosphere bodies unchanged');
  assert.match(app, /uOpposition\.value=0\.55/, 'Moon wired (242: surge capped, capture was washed pale)');
  assert.match(app, /uNightEmissive\.value=1/, 'Earth city-light gate wired');
});

test('fake sky elements deleted, real catalogue kept', () => {
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false, 'deep-local-98: transit module deleted');
  assert.ok(!app.includes('1500*3'), 'random stars deleted');
  assert.ok(!app.includes('R1(ci+400)'), 'invented cloud sprites deleted');
  assert.match(app, /HYG Database v4\.1/, 'real catalogue remains');
  assert.match(app, /NASA SVS 4851/, 'real Milky Way imagery remains');
});
