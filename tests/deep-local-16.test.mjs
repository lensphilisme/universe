import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../universe-trajectory-map.js');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const sim = readFileSync(new URL('../simulation.html', import.meta.url), 'utf8');
const obs = readFileSync(new URL('../observation.html', import.meta.url), 'utf8');

test('north-pole projection: Moon at right moves counterclockwise (up)', () => {
  // Moon at +X, velocity for +Y angular momentum is -Z; screen y = +Z
  // so velocity on screen is up (negative y): counterclockwise.
  const p = M.projectNorthPole([384400e3, 0, 0]);
  assert.ok(Math.abs(M.screenAngleDeg(p)) < 1e-9);
  const later = M.projectNorthPole([384400e3 * Math.cos(0.1), 0, -384400e3 * Math.sin(0.1)]);
  assert.ok(M.screenAngleDeg(later) > 5, 'arrival ahead counterclockwise');
});

test('geometry: 51.9 deg misses, 1.0 deg intercepts, real dv formula', () => {
  const moonNowRel = [384400e3, 20000e3, 0];
  const a = 247 * Math.PI / 180;
  const moonArrivalRel = [384400e3 * Math.cos(a), 0, -384400e3 * Math.sin(a)];
  const v = M.parkingSpeedMps(200);
  assert.ok(v > 7700 && v < 7900, `parking speed ${v}`);
  const miss = M.geometry({ mode: 'now', planeDeg: 51.9, moonNowRel, moonArrivalRel, orbitSpeedMps: v });
  assert.equal(miss.verdict, 'MISS');
  assert.ok(Math.abs(miss.arrivalDeg - 247) < 1, `arrival ${miss.arrivalDeg}`);
  assert.ok(miss.missFrac < 0.65, `projected radius frac ${miss.missFrac}`);
  assert.ok(Math.abs(miss.dvMps - 2 * v * Math.sin(51.9 * Math.PI / 360)) < 1);
  assert.ok(miss.dvMps > 6500 && miss.dvMps < 7000, `dv ${miss.dvMps}`);
  const hit = M.geometry({ mode: 'hold', planeDeg: 1.0, moonNowRel, moonArrivalRel, orbitSpeedMps: v });
  assert.equal(hit.verdict, 'INTERCEPT');
  assert.ok(hit.missFrac > 0.999);
  assert.ok(hit.dvMps < 200, `dv ${hit.dvMps}`);
});

test('draw renders round trip, side-view wedge at actual angle', () => {
  const texts = [];
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'fillText') return (s) => texts.push(String(s));
      if (k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (typeof t[k] !== 'undefined') return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  const g = M.geometry({
    mode: 'now', planeDeg: 51.9,
    moonNowRel: [384400e3, 0, 0],
    moonArrivalRel: [0, 0, -384400e3],
    orbitSpeedMps: M.parkingSpeedMps(200)
  });
  M.draw(ctx, 390, 250, g);
  for (const s of ['Moon now', 'Moon at arrival', 'Outbound', 'Return', '✕ MISS', 'SIDE VIEW — plane angle', '51.9°', 'Moon plane', 'spacecraft plane'])
    assert.ok(texts.includes(s), `label ${s}: ${texts.join('|')}`);
});

test('map is Simulation only, toggle updates live, collapsible', () => {
  assert.ok(sim.includes('universe-trajectory-map.js'));
  assert.ok(!obs.includes('universe-trajectory-map.js'), 'no Observation leak');
  assert.match(app, /lcTrajectoryMap/);
  assert.match(app, /btnNow\.onclick=\(\)=>\{mode='now';render\(\);\}/);
  assert.match(app, /btnHold\.onclick=\(\)=>\{mode='hold';render\(\);\}/);
  assert.match(app, /lcWindowCollapse/);
  assert.match(app, /setInterval\(\(\)=>\{if\(!document\.body\.contains\(d\)\)/);
  assert.match(app, /lcMoonPlaneDegAt\(epoch,win\.inc\)/);
  assert.match(app, /GUIDANCE_ESTIMATE_DAYS\*86400000/);
  assert.match(app, /deep-local-16/);
});
