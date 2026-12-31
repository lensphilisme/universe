/* root306 cadence divergence: browser circ-50 (root305 C,
 * source guidance) captured peri729/inc87.7/margin0.2 vs
 * headless planner peri296/inc1.03/margin110.8. Root cause
 * reproduced headless on the same SPICE fixture by stepping
 * guidance at the flown app ds law (PT_FAST dsFar60 /
 * dsNearMoon10 / dsNearEarth20) instead of planner dt240:
 * circ peri547/inc73.35/margin31.1, elliptical
 * peri383/inc101.5/margin19.4; first correction 25.2 m/s
 * in both flown60 and browser C. Predictor knew the plane
 * (base inc81-106, out-of-plane ~-1,230 km) but the priced
 * plane-fixing candidate improved priced score <10% and/or
 * moved scalar miss off aim, so the correction burn gates
 * rejected it every 3 h. Fix: material plane-fix candidate
 * (TEI-infeasible-in-kind base, margin/inc gains, capturable
 * miss) burns without those two gates. Planner240 circ +
 * elliptical capture/burns bit-identical before/after. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-dragon-return.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const read = f => fs.readFileSync(
  new URL('../' + f, import.meta.url), 'utf8');

test('root306 anchors: plane-fix gate, stamp, gen', () => {
  const g = read('universe-guidance.js');
  assert.match(g, /root306 cadence divergence/);
  assert.match(g, /const _planeFix306=/);
  assert.match(g, /best\.score<baseScore\*0\.9\|\|\s*_planeFix306/);
  assert.match(read('universe-build.js'), /deep-local-275/);
  assert.equal(fs.readdirSync(new URL('../gen', import.meta.url)).length,
    69, 'gen stays 69 (integrator regenerates)');
});

/* SPICE fixture identical to root303-planner (root302 epoch) */
const rowsM = JSON.parse(read('assets/data/spice/spice-moon.json')).rows;
function interp(rows, jd) {
  let lo = 0, hi = rows.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1;
    if (rows[m][0] <= jd) lo = m; else hi = m; }
  const a = rows[lo], b = rows[lo + 1], dt = (b[0] - a[0]) * 86400,
    f = (jd - a[0]) / (b[0] - a[0]);
  const f2 = f * f, f3 = f2 * f, h00 = 2 * f3 - 3 * f2 + 1,
    h10 = (f3 - 2 * f2 + f) * dt, h01 = -2 * f3 + 3 * f2,
    h11 = (f3 - f2) * dt;
  const d00 = (6 * f2 - 6 * f) / dt, d10 = 3 * f2 - 4 * f + 1,
    d01 = (-6 * f2 + 6 * f) / dt, d11 = 3 * f2 - 2 * f;
  const p = [], v = [];
  for (let i = 0; i < 3; i++) {
    p.push((h00 * a[1 + i] + h10 * a[4 + i] + h01 * b[1 + i] +
      h11 * b[4 + i]) * 1000);
    v.push((d00 * a[1 + i] + d10 * a[4 + i] + d01 * b[1 + i] +
      d11 * b[4 + i]) * 1000);
  }
  return { p, v };
}
const epochMs = Date.UTC(2026, 11, 31, 4, 13, 0);
const JD0 = epochMs / 86400000 + 2440587.5;
const app = v => [v[0], v[2], -v[1]];
const moonRelApp = t => { const m = interp(rowsM, JD0 + t / 86400);
  return { p: app(m.p), v: app(m.v) }; };
function epochInput(altKm) {
  const D2R = Math.PI / 180, eps = 23.4392811 * D2R;
  const norm = v => { const l = Math.hypot(...v);
    return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const eq2app = v => { const y = Math.cos(eps) * v[1] +
    Math.sin(eps) * v[2], z = -Math.sin(eps) * v[1] +
    Math.cos(eps) * v[2]; return [v[0], z, -y]; };
  const d = (epochMs - Date.UTC(2000, 0, 1, 12)) / 86400000,
    T = d / 36525;
  let gmst = (280.46061837 + 360.98564736629 * d +
    0.000387933 * T * T - T * T * T / 38710000) % 360;
  if (gmst < 0) gmst += 360;
  const lat = 28.6084 * D2R, lon = (-80.6043 + gmst) * D2R;
  const up = norm(eq2app([Math.cos(lat) * Math.cos(lon),
    Math.cos(lat) * Math.sin(lon), Math.sin(lat)]));
  const east = norm(eq2app([-Math.sin(lon), Math.cos(lon), 0]));
  const north = norm(cross(up, east));
  const az = Math.asin(Math.min(1, Math.cos(lat) / Math.cos(lat)));
  const vdir = norm([0, 1, 2].map(i =>
    north[i] * Math.cos(az) + east[i] * Math.sin(az)));
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0],
    R = Re + 200e3, vc = Math.sqrt(muE / R);
  const pole = eq2app([0, 0, 1]);
  const m0 = moonRelApp(0);
  return { state: { p: up.map(u => u * R),
      v: vdir.map(u => u * vc), elapsed: 0,
      propulsion: { dryKg: 10487, fuelKg: 4245, onboardKg: 2562,
        kitKg: 1683, ispS: 300, thrustN: 1600, thrusterCount: 4,
        thrustPerThrusterN: 400, usedDeltaVMps: 0,
        destinationId: 'moon', spacecraft: 'crew-dragon',
        heatShield: 'lunar', shieldId: 'lunar',
        guidancePhase: 'upper-stage-tli-wait',
        lunarOrbitAltKm: altKm || undefined,
        lunarOrbitsBeforeReturn: '1', lunarOrbitsCustom: 3,
        massKg: 10487 + 4245 + 3900 + 25504,
        upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
          thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } } },
    earth: { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], pole,
      omega: pole.map(x => x * 7.2921159e-5) },
    moon: { id: 'moon', p: m0.p.slice(), v: m0.v.slice() },
    moonAt: t => { const m = moonRelApp(t);
      return { id: 'moon', p: m.p, v: m.v }; },
    moonModelLabel: 'spice-ephemeris (same Moon as flight)',
    epochMs };
}


/* Step guidance at the flown app ds law to return-wait. */
function flyFlown60(altKm) {
  const input = epochInput(altKm);
  const s = P.start(input.state.p.slice(), input.state.v.slice());
  s.elapsed = 0;
  s.propulsion = JSON.parse(JSON.stringify(input.state.propulsion));
  const prop = s.propulsion;
  const earth = { id:'earth', p:[0,0,0], v:[0,0,0],
    mu:P.bodies.earth[1], radius:P.bodies.earth[0],
    pole:input.earth.pole, omega:input.earth.omega };
  let t = 0, minMoon = 1e18, capture = null;
  while (t < 9*86400) {
    const m = input.moonAt(t);
    const moon = { id:'moon', p:m.p, v:m.v,
      mu:P.bodies.moon[1], radius:P.bodies.moon[0] };
    const md = Math.hypot(s.p[0]-moon.p[0], s.p[1]-moon.p[1],
      s.p[2]-moon.p[2]);
    const rE = Math.hypot(...s.p);
    if (md < minMoon) minMoon = md;
    const dt = md < 8e7 ? 10 : rE < 3e7 ? 20 : 60;
    P.step(s, dt, { p:moon.p, v:moon.v }, [earth, moon],
      P.G0, 30000);
    t += dt;
    const d = prop._flight291 || {};
    if (prop.guidancePhase === 'lunar-orbit' && !capture)
      capture = { periAltKm:d.lunarPeriAltKm,
        apoAltKm:d.lunarApoAltKm, incDeg:d.captureIncDeg,
        teiMarginMps:d.teiMarginMps,
        degraded:prop._lunarDegraded304 || null };
    if (prop.guidancePhase === 'return-wait') break;
  }
  return { capture, minMoonKm:minMoon/1000,
    corrTotalDvMps:(prop._flight291||{}).corrTotalDvMps,
    endPhase:prop.guidancePhase };
}

test('root306 flown60 circ-50: shaped capture, margin kept',
  { timeout: 300000 }, () => {
  const r = flyFlown60(50);
  assert.equal(r.endPhase, 'return-wait');
  assert.ok(r.capture, 'captures at flown cadence');
  assert.ok(r.capture.periAltKm <= 300,
    'shaped peri <=300 (was 547): ' + r.capture.periAltKm);
  assert.ok(r.capture.incDeg < 30,
    'inc <30 (was 73.35): ' + r.capture.incDeg);
  assert.ok(r.capture.teiMarginMps > 90,
    'margin >90 (was 31.1): ' + r.capture.teiMarginMps);
  assert.ok(r.minMoonKm - 1737.4 > 100,
    'lowest passage alt ' + (r.minMoonKm - 1737.4));
  assert.equal(r.capture.degraded.shaped304, true);
});

test('root306 flown60 elliptical: planar capture restored',
  { timeout: 300000 }, () => {
  const r = flyFlown60(0);
  assert.equal(r.endPhase, 'return-wait');
  assert.ok(r.capture, 'captures at flown cadence');
  assert.ok(r.capture.incDeg < 10,
    'inc <10 (was 101.5): ' + r.capture.incDeg);
  assert.ok(r.capture.teiMarginMps > 120,
    'margin >120 (was 19.4): ' + r.capture.teiMarginMps);
  assert.ok(Math.abs(r.capture.periAltKm - 1191) < 200,
    'peri near planner 1191: ' + r.capture.periAltKm);
});
