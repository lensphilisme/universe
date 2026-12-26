import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
/* Multi-constraint Moon launch-window solver: fixed-epoch tests
 * drive the exact solver block extracted from app.js with an
 * analytic ephemeris (rotating Earth, fixed Sun/Moon vectors), so
 * solar elevation, plane angle, illumination, ranking and window
 * duration are asserted against geometry known by construction. */
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const block = app.slice(app.indexOf('/* launch-window-solver:start */'),
  app.indexOf('/* launch-window-solver:end */'));
assert.ok(block.length > 1000, 'solver block present');
const D2R = Math.PI / 180;
const api = new Function('D2R', block +
  ';return{lcMoonWindowSolve,lcSunAtSite,lcParkingPlaneDeg,lcMoonLighting,lcFmtCape,lcFmtUtc,LC_CAPE,LC_WINDOW};')(D2R);

const lat = 28.6084 * D2R, lon = -80.6043 * D2R;
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const up0 = norm([Math.cos(lat)*Math.cos(lon), Math.sin(lat), -Math.cos(lat)*Math.sin(lon)]);
const east0 = norm([-Math.sin(lon), 0, -Math.cos(lon)]);
const north0 = norm(cross(up0, east0));
const AU = 1.496e11, MOON_D = 384400e3;
const NOW = Date.UTC(2026, 11, 25, 17, 46, 0);

/* Earth at origin rotating about +Y (sidereal day); Sun and Moon
 * fixed inertial vectors. Moon normal = north0, so the parking
 * plane (inc = Cape latitude, ship normal = local north) aligns
 * exactly once per sidereal day, at identity orientation. */
function fakeDeps(sunDir, moonNormal = north0) {
  const moonR = east0.map(x => x * MOON_D);
  const moonV = norm(cross(moonNormal, moonR)).map(x => x * 1022);
  const pos = {
    earth: [0, 0, 0],
    sun: sunDir.map(x => x * AU),
    moon: moonR,
  };
  return {
    bodyInto(id, ms, out) { const p = pos[id]; if (!p) return null;
      out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; return out; },
    bodyVelInto(id, ms, out) { const v = id === 'moon' ? moonV : [0, 0, 0];
      out[0] = v[0]; out[1] = v[1]; out[2] = v[2]; return out; },
    orientation(id, ms) {
      const th = 2 * Math.PI * (ms - NOW) / 86164000;
      return { x: 0, y: Math.sin(th / 2), z: 0, w: Math.cos(th / 2) };
    },
  };
}
const solve = (deps, nowMs = NOW) => api.lcMoonWindowSolve({
  nowMs, incDeg: 28.6084, parkingAltKm: 200, lunarOrbitAltKm: 0, deps });

test('solar elevation + solar time at fixed epoch (Sun at zenith / nadir)', () => {
  const day = api.lcSunAtSite(NOW, 28.6084, -80.6043, fakeDeps(up0));
  assert.ok(Math.abs(day.elevDeg - 90) < 0.01, `elev ${day.elevDeg}`);
  assert.equal(day.label, 'daylight');
  assert.ok(Math.abs(day.solarTimeH - 12) < 0.05, `solar ${day.solarTimeH}`);
  const night = api.lcSunAtSite(NOW, 28.6084, -80.6043, fakeDeps(up0.map(x => -x)));
  assert.ok(Math.abs(night.elevDeg + 90) < 0.01, `elev ${night.elevDeg}`);
  assert.equal(night.label, 'NIGHT');
  assert.equal(night.daylight, false);
});

test('parking plane vs Moon plane at fixed epochs', () => {
  const deps = fakeDeps(up0);
  assert.ok(api.lcParkingPlaneDeg(NOW, 28.6084, deps) < 0.01, 'aligned at identity');
  const quarter = api.lcParkingPlaneDeg(NOW + 86164000 / 4, 28.6084, deps);
  assert.ok(quarter > 35 && quarter < 45, `quarter-day plane ${quarter}`);
});

test('Moon illumination + lunar-orbit eclipse at fixed geometry', () => {
  /* Full Moon: Sun opposite the Moon as seen from Earth. */
  const full = api.lcMoonLighting(NOW, 100, fakeDeps([-1, 0, 0], [0, 1, 0]));
  /* fakeDeps moon sits along east0; rebuild exact axis geometry: */
  const axis = {
    bodyInto(id, ms, out) { const p = { earth: [0,0,0], sun: [-AU,0,0], moon: [MOON_D,0,0] }[id];
      out[0]=p[0]; out[1]=p[1]; out[2]=p[2]; return out; },
    bodyVelInto(id, ms, out) { const v = id === 'moon' ? [0,0,-1022] : [0,0,0];
      out[0]=v[0]; out[1]=v[1]; out[2]=v[2]; return out; },
    orientation: () => ({ x: 0, y: 0, z: 0, w: 1 }),
  };
  const lit = api.lcMoonLighting(NOW, 100, axis);
  assert.ok(lit.illum > 0.99, `full illum ${lit.illum}`);
  assert.ok(Math.abs(lit.betaDeg) < 0.1, `beta ${lit.betaDeg}`);
  assert.ok(lit.eclipseFraction > 0.35 && lit.eclipseFraction < 0.43,
    `eclipse fraction ${lit.eclipseFraction}`);
  const darkAxis = { ...axis, bodyInto(id, ms, out) {
    const p = { earth: [0,0,0], sun: [AU,0,0], moon: [MOON_D,0,0] }[id];
    out[0]=p[0]; out[1]=p[1]; out[2]=p[2]; return out; } };
  assert.ok(api.lcMoonLighting(NOW, 100, darkAxis).illum < 0.01, 'new Moon dark');
  assert.ok(full.illum >= 0 && full.illum <= 1);
});

test('solver: daylight window ranked, duration, open/close, reasons', () => {
  /* Start 6 h before the daily alignment; Sun at zenith then. */
  const win = solve(fakeDeps(up0), NOW - 6 * 3600000);
  assert.ok(win, 'solver returns');
  assert.equal(win.anyFeasible, true);
  assert.equal(win.feasible, true);
  assert.ok(win.windows.length >= 2, `windows ${win.windows.length}`);
  assert.ok(win.best.planeDeg <= api.LC_WINDOW.thresholdDeg);
  assert.ok(win.best.sun.elevDeg > 50, `best Sun elev ${win.best.sun.elevDeg}`);
  assert.equal(win.best.sun.label, 'daylight');
  assert.ok(win.best.reasons.some(r => /daylight pad/.test(r)));
  assert.ok(win.best.durationMin > 15 && win.best.durationMin < 120,
    `duration ${win.best.durationMin} min`);
  assert.ok(win.best.openMs <= win.best.ms && win.best.ms <= win.best.closeMs);
  assert.ok(Math.abs((win.best.closeMs - win.best.openMs) / 60000 - win.best.durationMin) < 1);
  assert.ok(win.ms >= NOW - 6 * 3600000, 'never in the past');
  assert.ok(win.best.score > win.now.score, 'window beats launching 6 h early');
  const scores = win.windows.map(w => w.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a), 'ranked by score');
  assert.ok(win.best.planeDvMps < 700, `plane dv ${win.best.planeDvMps}`);
  assert.ok(win.best.missionDays > 8 && win.best.missionDays < 16,
    `mission estimate ${win.best.missionDays} d`);
  assert.ok(win.best.splashMs > win.best.arrivalMs && win.best.arrivalMs > win.best.ms);
  assert.ok(win.best.recovery && Number.isFinite(win.best.recovery.elevDeg));
});

test('solver: night plane window named, scored below daylight (daylight219)', () => {
  const nightWin = solve(fakeDeps(up0.map(x => -x)), NOW - 6 * 3600000);
  const night = nightWin.windows.find(w => w.kind === 'plane');
  assert.ok(night, 'plane window listed');
  assert.equal(night.sun.label, 'NIGHT');
  assert.ok(night.warnings.some(w => /NIGHT launch/.test(w)),
    `warnings ${night.warnings}`);
  assert.equal(nightWin.best.sun.label, 'daylight');
  assert.ok(night.score < nightWin.best.score,
    `night ${night.score} vs daylight best ${nightWin.best.score}`);
});

test('solver: no feasible plane window is honest, still warn-and-allow', () => {
  /* Moon normal along Earth pole: parking plane never aligns. */
  const win = solve(fakeDeps(up0, [0, 1, 0]));
  assert.equal(win.anyFeasible, false);
  assert.equal(win.feasible, false);
  assert.ok(win.best.planeDeg > api.LC_WINDOW.thresholdDeg);
  /* daylight219: best is a daylight epoch, duration = Sun-above-horizon */
  assert.equal(win.best.kind, 'daylight');
  assert.equal(win.best.sun.label, 'daylight');
  assert.ok(win.best.durationMin > 60);
  assert.ok(win.best.warnings.some(w => /above .* threshold/.test(w)));
  assert.ok(win.ms >= NOW);
});

test('solver: daylight epoch outranks night plane-aligned window (daylight219)', () => {
  /* Alignment at identity with Sun at nadir = night plane window;
   * daylight interval half a day away must rank first. */
  const win = solve(fakeDeps(up0.map(x => -x)), NOW - 6 * 3600000);
  assert.equal(win.best.sun.label, 'daylight', `best ${win.best.sun.label} score ${win.best.score}`);
  assert.equal(win.best.kind, 'daylight');
  assert.ok(win.windows.some(w => w.kind === 'plane' && w.sun.label === 'NIGHT'),
    'night plane window still listed, named');
  assert.ok(win.best.score > win.windows.find(w => w.kind === 'plane').score);
});

test('real epoch formatting: Cape + UTC', () => {
  assert.equal(api.lcFmtCape(NOW), 'Dec 25, 12:46');
  assert.match(api.lcFmtUtc(NOW), /Dec 25, 17:46 UTC/);
});

test('solver wired to real ephemeris helpers; UI makes no unverified daylight claim', () => {
  assert.match(block, /physicalBodyInto/);
  assert.match(block, /bodyVelocityMpsInto/);
  assert.match(block, /canonicalBodyOrientation/);
  assert.match(block, /bodyInto\('sun'/);
  assert.doesNotMatch(app, /Launch now keeps daylight/);
  assert.match(app, /Ranked windows:/);
  assert.match(app, /lcWindowAssessLine\(win\.best\)/);
  assert.match(app, /Hold, then launch/);
  assert.match(app, /launch-window-choice/);
});
