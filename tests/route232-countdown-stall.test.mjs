import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

/* route232: T-10 stall audit. Three stacked causes, all pinned:
 * 1. updateLaunch returned early while surfacePreparing (DEM fetch allows
 *    60 s) -> countdown frozen at T-10 unbounded.
 * 2. 100 ms frame credit -> 0.1 sim-s per painted frame; at fps 0.08 the
 *    10 s count needed ~100 frames (~21 min wall), iPhone 2.5 fps 40 s.
 * 3. Warmup compiles pumped through terminal count at collapsed fps
 *    (programs 228 -> 323 in the integrate231 gate). */

test('route232 surfacePreparing never freezes countdown; T-2.2/deadline fallback', () => {
  assert.doesNotMatch(app, /if\(!st\.mission&&st\.surfacePreparing\)return;/);
  assert.match(app, /surfaceDeadlineMs=performance\.now\(\)\+8000/);
  assert.match(app, /!st\.surfacePreparing\|\|st\.t>=-2\.2\|\|performance\.now\(\)>\(st\.surfaceDeadlineMs\|\|Infinity\)/);
  assert.match(app, /surface-prepare-fallback232/);
  assert.match(app, /try\{loadGlobalDem\('earth'\);\}/, 'DEM cache warmed at pad entry');
});

test('route232 wall-true launch dt capped 1 s, observatory credit unchanged', () => {
  assert.match(app, /var launchDt232=\(S\.flight\.launchActive&&typeof launchState!=='undefined'&&launchState&&!launchState\.done&&!document\.hidden\)\?Math\.min\(credit\.gapMs,1000\)\/1000:dt;/);
  assert.match(app, /launchClockStep\(launchDt232\)/);
  assert.equal((app.match(/updateLaunch\(launchDt232\)/g) || []).length, 2);
  assert.match(app, /MAX_FRAME_CREDIT_MS|creditMs:Math\.min\(Math\.max\(0,gapMs\),100\)/);
});

test('route232 warmup yields in terminal count at fps<12', () => {
  assert.match(app, /launchState\.t>=-10&&typeof perfState!=='undefined'&&perfState\.fps<12 \/\*route232/);
});

/* Numeric: extract the real launchClockStep + sep cap and drive it. */
function clockStep() {
  const a = app.indexOf('function sep229LaunchCapS');
  const b = app.indexOf('/*@/world*/', a);
  assert.ok(a > 0 && b > a);
  const src = app.slice(a, b);
  const fn = new Function('launchState', 'qaMode', 'UniverseSpeed', 'window',
    'clockClampRate', 'clockRawDt', 'UniverseRuntime', src + ';return launchClockStep;');
  return (state, dt) => fn(state, false,
    { simDt: d => d * 100, get: () => 100 },
    { UniverseRuntime: { boundedStep: (r, steps) => Math.min(r, steps * 0.1),
        quality: () => ({ physicsSteps: 24 }) } },
    () => null, dt,
    { boundedStep: (r, steps) => Math.min(r, steps * 0.1),
      quality: () => ({ physicsSteps: 24 }) })(dt);
}
test('route232 clock: low-fps countdown/ascent track wall, sep stays 0.25', () => {
  const step = clockStep();
  // fps 0.08 frame, wall-true dt capped 1 s: count advances 1 sim-s/frame
  assert.equal(step({ t: -10, snap: null, mission: null }, 1), 1);
  // normal 60 fps unchanged: rate cap 1x binds
  assert.ok(Math.abs(step({ t: -10, snap: null, mission: null }, 1 / 60) - 1 / 60) < 1e-9);
  // ascent-s1 low fps: up to 1 sim-s/frame (was 0.1 via credit, 0.25 bound)
  assert.equal(step({ t: 30, snap: { phase: 'ascent-s1', altitude: 10000 }, mission: { done: false }, acc: 0 }, 1), 1);
  // separation-adjacent: still 0.25 so disconnect paints within 0.25 sim-s
  assert.equal(step({ t: 150, snap: { phase: 'sep-coast', altitude: 70000 }, mission: { done: false }, acc: 0 }, 1), 0.25);
  assert.equal(step({ t: 600, snap: { phase: 'dragon-coast', altitude: 200000 }, mission: { done: false }, acc: 0 }, 1), 0.25);
  // backlog freeze preserved
  assert.equal(step({ t: 30, snap: { phase: 'ascent-s1', altitude: 10000 }, mission: { done: false }, acc: 2 }, 1), 0);
});
