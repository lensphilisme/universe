import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/* root277 splash black: renderDestinationFrame hardcoded the space
 * background/fog at every altitude, so daylight main/splash sky was
 * the atmosphere shell's thin alpha over black (276: (0,0,14) at
 * sunDot 0.28, daylight01 1). The destination frame must drive the
 * same sky scene state as the surface frame: sky colour by body,
 * altitude mix inside driveSceneState (space in orbit), daylight
 * scale from true sun elevation at the ship. */
const app = fs.readFileSync(new URL('../simulation-app.js', import.meta.url), 'utf8');

test('root277 destination frame drives sky background/fog, not hardcoded space', () => {
  const i = app.indexOf('function renderDestinationFrame()');
  assert.ok(i > 0, 'renderDestinationFrame present');
  const block = app.slice(i, i + 4000);
  /* builder strips comments from simulation-app.js; pin code tokens
   * there and the root277 comment in app.js source (integrator port) */
  assert.match(block, /_sunDot277/);
  assert.match(fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8'),
    /root277 splash black/, 'fix lives in app.js source, survives build-entries');
  assert.doesNotMatch(block, /backgroundDay:_sceneBgSpace,fogColor:_sceneBgSpace,fogFarBase:60000,dayMix:1/,
    'space background/fog no longer hardcoded for descent');
  assert.match(block, /SURF_SKY\[view\.id\]/, 'sky colour from the one surface sky table');
  assert.match(block, /backgroundDay:_sky277\?_cfgBgColor\.set\(_sky277\.zen\)\.multiplyScalar\(_day277\):_sceneBgSpace/,
    'airless bodies keep space colour, sky bodies scale by daylight');
  assert.match(block, /fogColor:_sky277\?_cfgFogColor\.set\(_sky277\.hor\):_sceneBgSpace/);
  assert.match(block, /dayMix:_day277/);
});

test('root277 daylight scale is the guidance daylight01 law on sun elevation', () => {
  const day = sunDot => Math.max(0, Math.min(1, (sunDot + .12) / .35));
  assert.equal(day(0.28), 1, '276 splash sunDot 0.28 is full daylight');
  assert.equal(day(-0.187), 0, 'fast-diag night splash stays dark');
  assert.ok(day(0) > 0.3 && day(0) < 0.4, 'terminator partial');
  assert.match(app, /_day277=Math\.max\(0,Math\.min\(1,\(_sunDot277\+\.12\)\/\.35\)\)/);
  assert.match(app, /_sunDot277=-\(_ek277\[0\]\*view\.offset\[0\]/,
    'sun elevation from Earth heliocentric direction and ship offset');
});

test('root277 altitude for sky mix uses local surface radius', () => {
  assert.match(app, /view\.rangeKm-\(view\.surfaceRadiusKm\|\|_tb\?\.radiusKm\|\|0\)/,
    'splash altitude ~0 (sky), orbit 200 km (space mix), not mean-radius offset');
});
