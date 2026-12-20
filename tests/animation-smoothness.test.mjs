/* Animation smoothness: delta-time correctness.
   Smoothing factors must settle at the same wall-clock rate at any
   refresh rate (30/60/120 Hz phones and desktops), easing curves must
   start and end at rest with no mid-course velocity jump, and a
   mid-descent reversal must ascend from the current altitude instead
   of teleporting to eye height. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

/* Pull the real helper definitions out of app.js and evaluate them. */
function extractFn(src, name) {
  const m = src.match(new RegExp('function ' + name + '\\([^)]*\\)\\{[^}]*\\}'));
  assert.ok(m, name + ' defined in app.js');
  return eval('(' + m[0] + ')');
}
const dampK = extractFn(app, 'dampK');
const easeInOut = extractFn(app, 'easeInOut');

test('dampK retention per second is refresh-rate independent', () => {
  for (const rate of [2.45, 4.2, 5.44, 9.75]) {
    const retentions = [30, 60, 120, 240].map(fps =>
      Math.pow(1 - dampK(rate, 1 / fps), fps));
    for (const r of retentions) {
      assert.ok(Math.abs(r - Math.exp(-rate)) < 1e-9,
        `rate ${rate}: retention ${r} != exp(-rate)`);
    }
  }
  assert.equal(dampK(5, 0), 0, 'no elapsed time, no movement');
});

test('dampK rates reproduce the 60 fps constants they replaced', () => {
  const at60 = rate => dampK(rate, 1 / 60);
  assert.ok(Math.abs(at60(5.44) - (4 / 60 + 0.02)) < 0.001, 'approach camera');
  assert.ok(Math.abs(at60(4.2) - (4 / 60 + 0.001)) < 0.001, 'surface look');
  assert.ok(Math.abs(at60(2.45) - 2.4 / 60) < 0.001, 'layer fades');
  assert.ok(Math.abs(at60(9.75) - 0.15) < 0.001, 'follow settle');
});

test('no fixed per-frame smoothing increments remain in app.js', () => {
  assert.doesNotMatch(app, /dt\*4\+0\.02/, 'approach lerp is dt-exact');
  assert.doesNotMatch(app, /walkBob\|\|0\)\*0\.9/, 'walk bob decay is dt-exact');
  assert.doesNotMatch(app, /controls\.target\.lerp\(tmpV,0\.15\)/);
  assert.match(app, /controls\.dampingFactor=1-Math\.pow\(0\.94,Math\.max\(dt,0\)\*60\)/,
    'OrbitControls inertia is scaled by real frame dt');
});

test('camera-flight easing starts/ends at rest, C1 at the midpoint', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  const vel = t => (easeInOut(t + 1e-6) - easeInOut(t - 1e-6)) / 2e-6;
  assert.ok(Math.abs(vel(0.001)) < 0.01, 'no lurch at flight start');
  assert.ok(Math.abs(vel(0.999)) < 0.01, 'no lurch at flight end');
  assert.ok(Math.abs(vel(0.499) - vel(0.501)) < 0.01, 'no velocity jump mid-flight');
  /* smoothstep (descent/ascent/transit) has the same property */
  const ss = k => k * k * (3 - 2 * k);
  const sv = t => (ss(t + 1e-6) - ss(t - 1e-6)) / 2e-6;
  assert.ok(Math.abs(sv(0.001)) < 0.01 && Math.abs(sv(0.999)) < 0.01);
  assert.ok(Math.abs(sv(0.5) - 1.5) < 0.01, 'peak rate is 1.5x mean, bounded');
});

test('observation landing/rising teleports; no preview descent to reverse', () => {
  // Owner 2026-12-14: preview descent/ascent deleted. Observation
  // landing teleports to real terrain, rising teleports to picked orbit.
  assert.doesNotMatch(app, /fromAltKm/);
  assert.match(app, /function observationTeleportSurface\(id,site\)/);
  assert.match(app, /enterOrbit\(cfgC\.id,makeOrbitState\(cfgC\.id,pickedC\)\.distanceKm,0\)/);
});

test('dead transit scene deleted; live fly honours reduced motion', () => {
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false,
    'deep-local-98: transit module deleted both worlds');
  assert.doesNotMatch(app, /UniverseTransit/);
  assert.match(app, /if\(reducedMotion\|\|\(SETTINGS\.flight===0&&!forceAnim\)\)durMs=Math\.min\(durMs\|\|0,120\)/,
    'Observation fly capped at 120 ms under reduced motion');
  assert.match(app, /function startObserverTransit\(from,to,opts\)/,
    'live Observation fly preserved');
});

test('exit is clean: no atmosphere climb/entry animation anywhere', () => {
  assert.doesNotMatch(app, /UniverseTransit\.start/);
  assert.doesNotMatch(app, /climbLast|surfCamera\.position\.y\+= \(2\.2/);
  assert.match(app, /Clean exit \(owner\): no atmosphere-entry\/climb animation/);
});

test('UI animation cost: no layout-property transitions, no backdrop blur', () => {
  assert.doesNotMatch(css, /transition:(?:\s*|[^;}]*,\s*)(width|height|top|left|margin|all)\b/,
    'style.css transitions animate transform/opacity only');
  const cssNoSupports = css.replace(/@supports[^}]*}/g, '');
  assert.doesNotMatch(cssNoSupports, /backdrop-filter:\s*blur/,
    'panels are >=85% opaque; backdrop blur over the live canvas is pure cost');
});

test('single rAF chain: travel steps are driven by the main loop', () => {
  const rafSites = app.match(/requestAnimationFrame\(/g) || [];
  /* main loop re-register + pageshow restart + boot + one-shot double-rAF
     paint deferral at Simulation entry; travel callbacks
     register into the S.flight.travelStep slot instead of their own chain. */
  assert.ok(rafSites.length <= 5, `requestAnimationFrame sites: ${rafSites.length}`);
  assert.match(app, /if\(S\.flight\.travelStep\)\{var _ts=S\.flight\.travelStep;S\.flight\.travelStep=null;try\{_ts\(now\);_ts\.__attempts=0\}catch\(_tse\)\{[\s\S]*?queueTravelStep\(_ts\)/); /* deep-local-21: success resets attempts; throw always requeues, physics step never dies */
});
