/* root303: Moon planner stabilisation.
 * Root302 flown epoch: planner capture inc 42.4 deg vs flown
 * 4.6 deg, 100 s wall budget exhausted day 29.8 in return-wait
 * search; verdict incomplete-budget (honest, but not closing).
 * Root cause measured headless: planner propagated a two-body
 * Kepler Moon from the epoch state while flight integrates
 * SPICE and flown guidance searches re-anchor their Kepler
 * predictor to SPICE at every search. Kepler-vs-SPICE Moon on
 * that epoch: 63 km day 1, 2,504 km at capture (the size of
 * the 3,000 km B-plane aim), 59,974 km day 18. A TEI-starved
 * capture plane then makes return-wait search for weeks:
 * _retCheckAt stuck grid is 17 angles x 10 dv + bisections,
 * each candidate a full Earth-return prediction.
 * Fix: worker fetches the same SPICE Moon the flight flies;
 * planner-clone-only predictor coast sampling x2 (flown
 * sampling untouched); return-wait stretch cap x16 (one TEI
 * search per perilune passage); _corrAt/_retCorrAt never
 * stretched. Warnings only — Launch/Hold/Go never gated.
 * Headless is not iPhone proof. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-dragon-return.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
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
/* Root302 epoch geometry: liftoff Dec 30 23:13 Cape =
 * Dec 31 04:13 UTC, Heavy + Crew Dragon Moon preset (kit 1683,
 * reserve 18, payload 12519, 1 lunar orbit), parking
 * synthesised over the Cape at 200 km in the assessed plane
 * (plane 1.03 deg here vs panel 1.0, TLI plane 1.12 / lead
 * 117.4 vs panel 1.1 / 117 — reconstruction, not the exact
 * browser input state). App frame [ecl x, ecl z, -ecl y]. */
const epochMs = Date.UTC(2026, 11, 31, 4, 13, 0);
const JD0 = epochMs / 86400000 + 2440587.5;
const app = v => [v[0], v[2], -v[1]];
const moonRelApp = t => { const m = interp(rowsM, JD0 + t / 86400);
  return { p: app(m.p), v: app(m.v) }; };
function epochInput(withSpice) {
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
  const input = { state: { p: up.map(u => u * R),
      v: vdir.map(u => u * vc), elapsed: 0,
      propulsion: { dryKg: 10487, fuelKg: 4245, onboardKg: 2562,
        kitKg: 1683, ispS: 300, thrustN: 1600, thrusterCount: 4,
        thrustPerThrusterN: 400, usedDeltaVMps: 0,
        destinationId: 'moon', spacecraft: 'crew-dragon',
        heatShield: 'lunar', shieldId: 'lunar',
        guidancePhase: 'upper-stage-tli-wait',
        lunarOrbitsBeforeReturn: '1', lunarOrbitsCustom: 3,
        massKg: 10487 + 4245 + 3900 + 25504,
        upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
          thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } } },
    earth: { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], pole,
      omega: pole.map(x => x * 7.2921159e-5) },
    moon: { id: 'moon', p: m0.p.slice(), v: m0.v.slice() },
    epochMs };
  if (withSpice) {
    input.moonAt = t => { const m = moonRelApp(t);
      return { id: 'moon', p: m.p, v: m.v }; };
    input.moonModelLabel = 'spice-ephemeris (same Moon as flight)';
  }
  return input;
}

test('root303 root cause: Kepler Moon diverges from SPICE by capture', () => {
  const m0 = moonRelApp(0);
  const pred = P.moonPredictor({ id: 'earth', p: [0, 0, 0], v: [0, 0, 0] },
    { id: 'moon', p: m0.p, v: m0.v });
  const errKm = days => { const k = pred.at(days * 86400),
      s = moonRelApp(days * 86400);
    return Math.hypot(k.p[0] - s.p[0], k.p[1] - s.p[1],
      k.p[2] - s.p[2]) / 1000; };
  assert.ok(errKm(1) > 30 && errKm(1) < 150, 'day1 ' + errKm(1));
  assert.ok(errKm(6) > 2000, 'capture-epoch Kepler error km ' + errKm(6));
  assert.ok(errKm(18) > 30000, 'splash-epoch Kepler error km ' + errKm(18));
});

test('root303 epoch planner closes on SPICE Moon within budget', () => {
  const plan = P.planMoonMission291(epochInput(true),
    { horizonDays: 90, maxWallMs: 100000 });
  assert.equal(plan.moonModel, 'spice-ephemeris (same Moon as flight)');
  assert.equal(plan.verdict, 'closes',
    'verdict ' + plan.verdict + ' ' + plan.warnings.join('; '));
  assert.equal(plan.feasible, true);
  assert.equal(plan.wallBudgetHit, false);
  assert.ok(plan.wallMs <= 100000, 'wall ' + plan.wallMs);
  assert.ok(plan.tli && plan.tli.directTli, 'direct TLI, no phasing loop');
  assert.ok(!plan.phases.some(p => p.phase === 'phasing'),
    'no phasing phase: ' + plan.phases.map(p => p.phase).join(','));
  /* Eventual success is not correct: timing must be the flown
   * class (capture ~d6, splash ~d18), not a weeks-long loop. */
  assert.ok(plan.capture.day > 5 && plan.capture.day < 7,
    'capture day ' + plan.capture.day);
  assert.ok(plan.capture.captureIncDeg < 10,
    'capture inc ' + plan.capture.captureIncDeg + ' (was 42.4)');
  assert.ok(plan.capture.teiMarginMps > 100,
    'TEI margin ' + plan.capture.teiMarginMps);
  assert.ok(plan.tei.day > plan.capture.day && plan.tei.day < 16,
    'TEI day ' + plan.tei.day);
  assert.ok(plan.splash.day > 15 && plan.splash.day < 21,
    'splash day ' + plan.splash.day);
  assert.ok(plan.splash.fuelKg > 0, 'splash fuel ' + plan.splash.fuelKg);
  assert.ok(plan.warnings.some(w => /predictor coast sampling/.test(w)),
    'planner-only coarsening warned: ' + plan.warnings.join('; '));
  const fires = plan.profile303.searchFires;
  assert.ok(fires._corrAt > 0 && fires._retCheckAt > 0,
    'search profile present ' + JSON.stringify(fires));
});

test('root303 bad plane 20 deg: honest no-capture, never closes', () => {
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0];
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    pole: [0, 0, 1], omega: [0, 0, 7.2921159e-5] };
  const moon = { id: 'moon', p: [3.6e8, 0, 0], v: [0, 1022, 0] };
  const tilt = 20 * Math.PI / 180, R = Re + 252e3,
    vc = Math.sqrt(muE / R);
  const s = P.start([R, 0, 0],
    [0, vc * Math.cos(tilt), vc * Math.sin(tilt)]);
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'upper-stage-tli-wait',
    lunarOrbitsBeforeReturn: 1,
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  const plan = P.planMoonMission291(
    { state: s, earth, moon, epochMs }, { horizonDays: 90 });
  assert.equal(plan.feasible, false);
  assert.equal(plan.capture, null, 'bad plane captures nothing');
  assert.notEqual(plan.verdict, 'closes');
  assert.ok(plan.warnings.some(w => /no lunar capture/.test(w)),
    plan.warnings.join('; '));
});

test('root303 anchors: SPICE worker, planner-only flag, timers never stretched', () => {
  const worker = read('universe-planner-worker.js');
  assert.match(worker, /assets\/data\/spice\/spice-moon\.json/,
    'worker fetches the flown SPICE Moon');
  assert.match(worker, /spice-ephemeris \(same Moon as flight\)/);
  assert.match(worker, /maxWallMs:100000/, 'worker budget unchanged');
  const guid = read('universe-guidance.js');
  assert.match(guid, /prop\._planner303=1;/,
    'flag set on planner clone');
  assert.equal((guid.match(/_planner303=1/g) || []).length, 1,
    'flag set exactly once (planner clone, never flown)');
  assert.match(guid, /_stretchCap=\{_retCheckAt:16,_retFreeAt:16,_corrAt:2\}/);
  assert.doesNotMatch(guid, /_stretchCadence=\{[^}]*_retCorrAt/,
    '_retCorrAt never stretched');
  assert.match(guid, /_field!=='_corrAt'/,
    '_corrAt never stretched (cap x2 honoured as never)');
  /* moonPredictor memo is a pure-function cache: identical t
   * returns identical numbers, fresh predictor agrees. */
  const m0 = moonRelApp(0);
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0] };
  const a = P.moonPredictor(earth, { id: 'moon', p: m0.p, v: m0.v });
  const b = P.moonPredictor(earth, { id: 'moon', p: m0.p, v: m0.v });
  const t = 123456.7, x1 = a.at(t), x2 = a.at(t), y = b.at(t);
  assert.deepEqual(x1, x2);
  assert.deepEqual(x1, y, 'memo bit-identical to fresh predictor');
  assert.match(read('universe-build.js'), /deep-local-275/,
    'stamp stays 275');
  assert.equal(fs.readdirSync(new URL('../gen', import.meta.url)).length, 69,
    'gen stays 69 (integrator regenerates)');
});
