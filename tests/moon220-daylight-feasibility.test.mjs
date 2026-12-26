import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
/* moon220: daylight solver ranked plane-53.5deg daylight epoch
 * (Dec 26 09:17 Cape, Sun +21, score 45) #1 over the nightly
 * plane~1deg feasible window. Flown: TLI wait ~10 d to plane
 * ~35deg, phasing stuck 9.8-10.3deg T+21..53 d, dvUsed frozen
 * 397, Moon min 278,358 km, no capture. Cause: apoapsis align
 * futility floor (apoapsis radius off Moon plane ~10deg; align
 * candidate score == base every pass), node-align gates
 * (r>20 Mm, fuel>2,500 kg / affordability) never open, final
 * gate 2.9deg never opens. Fix: feasibility tier dominates
 * ranking, daylight preference among feasible, priced phasing
 * penalty + honest warning, guidance stall diagnostic. */
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const block = app.slice(app.indexOf('/* launch-window-solver:start */'),
  app.indexOf('/* launch-window-solver:end */'));
const D2R = Math.PI / 180;
const api = new Function('D2R', block +
  ';return{lcMoonWindowSolve,LC_WINDOW};')(D2R);
const lat = 28.6084 * D2R, lon = -80.6043 * D2R;
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2],
  a[0]*b[1]-a[1]*b[0]];
const up0 = norm([Math.cos(lat)*Math.cos(lon), Math.sin(lat),
  -Math.cos(lat)*Math.sin(lon)]);
const east0 = norm([-Math.sin(lon), 0, -Math.cos(lon)]);
const north0 = norm(cross(up0, east0));
const NOW = Date.UTC(2026, 11, 26, 14, 17, 0);
function fakeDeps(sunDir) {
  const moonR = east0.map(x => x * 384400e3);
  const moonV = norm(cross(north0, moonR)).map(x => x * 1022);
  const pos = { earth: [0,0,0], sun: sunDir.map(x => x * 1.496e11),
    moon: moonR };
  return {
    bodyInto(id, ms, out) { const p = pos[id];
      out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; return out; },
    bodyVelInto(id, ms, out) { const v = id === 'moon' ? moonV : [0,0,0];
      out[0] = v[0]; out[1] = v[1]; out[2] = v[2]; return out; },
    orientation(id, ms) {
      const th = 2 * Math.PI * (ms - NOW) / 86164000;
      return { x: 0, y: Math.sin(th / 2), z: 0, w: Math.cos(th / 2) };
    },
  };
}

test('moon220: daylight infeasible never outranks feasible night window', () => {
  /* Alignment (plane~0) at Sun nadir = night feasible; daylight
   * half a day away is plane~40deg infeasible, as flown. */
  const win = api.lcMoonWindowSolve({ nowMs: NOW - 6 * 3600000,
    incDeg: 28.6084, parkingAltKm: 200, lunarOrbitAltKm: 0,
    deps: fakeDeps(up0.map(x => -x)) });
  assert.equal(win.best.feasible, true);
  assert.ok(win.best.planeDeg <= api.LC_WINDOW.thresholdDeg,
    `best plane ${win.best.planeDeg}`);
  assert.equal(win.best.sun.label, 'NIGHT');
  const day = win.windows.find(w => w.kind === 'daylight');
  assert.ok(day, 'daylight epoch still listed');
  assert.equal(day.feasible, false);
  assert.equal(day.captureFeasible, false);
  assert.ok(day.rank > win.best.rank);
  assert.ok(day.score < win.best.score,
    `daylight ${day.score} vs feasible ${win.best.score}`);
  assert.ok(day.scoreParts.phasingPenalty <= -30,
    `penalty ${day.scoreParts.phasingPenalty}`);
  assert.ok(day.phasingAlignDvMps > 200,
    `align dv priced ${day.phasingAlignDvMps}`);
  assert.ok(day.warnings.some(w => /NO proven capture/.test(w)));
  assert.ok(day.warnings.some(w =>
    /Daylight does not make this feasible/.test(w)));
  assert.doesNotMatch(app, /guidance phasing aligns over coast/);
  assert.match(app, /INFEASIBLE — no proven capture/);
});

test('moon220: phasing stall at off-plane floor is priced, not silent', () => {
  const out = execFileSync(process.execPath,
    ['moon220-daylight/diag-phasing.mjs'],
    { cwd: new URL('..', import.meta.url).pathname,
      env: { ...process.env, MAX_DAYS: '6' },
      encoding: 'utf8', timeout: 120000 });
  const end = JSON.parse(out.trim().split('\n').pop().replace(/^END /, ''));
  assert.equal(end.phase, 'phasing');
  assert.equal(end.captureAvail, null);
  assert.match(end.phasingWarning, /stuck at apoapsis off-plane floor/);
  assert.match(end.phasingWarning, /final gate 2\.9° never opens/);
  assert.match(end.phasingWarning, /no proven capture/);
});

test('moon220: chosen feasible window captures, avail >= 300 m/s', () => {
  /* Solver #1 at Dec 26 09:17 Cape epoch: Dec 26 23:27 Cape,
   * plane 1.1deg (prove-solver.mjs, SPICE deps). Fly that epoch
   * offset/plane in the moon211/217 SPICE fixture. */
  const out = execFileSync(process.execPath,
    ['moon217-margin/diag.mjs'],
    { cwd: new URL('..', import.meta.url).pathname,
      env: { ...process.env, EPOCH_OFF_S: '85860', PLANE_DEG: '1.1' },
      encoding: 'utf8', timeout: 240000 });
  const cap = JSON.parse(out.split('\n')
    .find(l => l.startsWith('CAPTURE ')).slice(8));
  assert.ok(cap.avail >= 300, `capture avail ${cap.avail}`);
  assert.equal(cap.price.feasible, true);
  assert.ok(cap.price.marginMps > 0,
    `TEI margin ${cap.price.marginMps}`);
});
