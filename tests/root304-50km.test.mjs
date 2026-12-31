/* root304: Circular 50 km on the Moon preset.
 * Root303 flown: priced need 2,490 vs avail 1,000 m/s,
 * correction dv flown 0 (budget capped against priced
 * circular capture, predCaptureAvail -149.9), miss
 * 27,590 km, hyperbolic periapsis ~26,200 km alt, no
 * capture, 38 d phasing loop.
 * Audit: impulsive circ-50 capture+TEI at arrival v-inf
 * 0.87 km/s is ~843+832 = 1,675 m/s (vis-viva below);
 * panel 2,490 is the flown low-thrust spiral price. Both
 * exceed preset avail 1,000 total / 765 at arrival, so
 * circ-50 round trip is honestly infeasible — but capture
 * ellipse (~260) + TEI (~249) is not. Root cause was
 * pricing capture as the final circular orbit (apo=peri=
 * target) in captureDvEstMps + correction TEI price, and
 * omitting perilune-direction from the circular correction
 * score (105 deg capture plane when corrections did fly).
 * Fix (guidance only): price capture ellipse apo 28 Mm +
 * TEI; circularisation surplus-only above TEI price +
 * 130 m/s margin floor; at the floor accept best
 * achievable orbit, record _lunarDegraded304, count orbits
 * and TEI as elliptical. Elliptical route bit-identical
 * on this fixture (capture d5.947 peri 1,191/apo 25,568,
 * splash d18.483 before and after).
 * A2 follow-up: degraded peri was 1,160 km alt, not close.
 * Aim is target+600 = 650 km alt, +-10% deadband accepted
 * predicted 861, corrections stop at arrival entry
 * (100 Mm) and predictor/flown drift took actual perilune
 * to 1,167 km alt (no-capture flyby proof; B-plane inc
 * 1.01 deg was not the cause). Aim tightening to +350 /
 * +-5% re-rolled geometry worse (inc 3.44, splash fuel
 * 198 vs 249 kg) and still predicted 649 km alt, so
 * periapsis is set closed-loop at apoapsis instead:
 * degraded low targets (<=300 km) shape osculating peri
 * to <=300 km alt on a 0.85-apoapsis arc (~54 m/s flown,
 * TEI need falls ~35), return-wait maintenance holds a
 * 250 km osculating floor instead of raising peri back
 * to 1,200, and the degraded record latches at shaped
 * acceptance. Circ-50 preset: peri 296/apo 17,752,
 * margin 110.8, lowest passage 183 km alt, TEI d11.436,
 * splash d18.280 fuel 249 kg. Elliptical bit-identical. */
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

test('root304 pricing audit: circ-50 infeasible, ellipse not', () => {
  const mu = P.bodies.moon[1] / 1e9, R = P.bodies.moon[0] / 1000;
  const vinf = 0.870, vinfTei = 0.841; /* km/s, root303 arrival */
  const rp = R + 50, vc = Math.sqrt(mu / rp);
  assert.ok(Math.abs(vc * 3600 - 5962) < 2, 'circ50 speed km/h');
  assert.ok(Math.abs(2 * Math.PI * Math.sqrt(rp ** 3 / mu) /
    3600 - 1.884) < 0.01, 'circ50 period h');
  const capCirc = (Math.sqrt(vinf ** 2 + 2 * mu / rp) - vc) * 1000;
  const teiCirc = (Math.sqrt(vinfTei ** 2 + 2 * mu / rp) - vc) * 1000;
  assert.ok(capCirc > 830 && capCirc < 855, 'capCirc ' + capCirc);
  assert.ok(teiCirc > 820 && teiCirc < 845, 'teiCirc ' + teiCirc);
  assert.ok(capCirc + teiCirc > 1600,
    'impulsive circ capture+TEI exceeds preset avail 1000');
  /* capture ellipse at aim perilune 650 km alt, apo 28 Mm */
  const rpE = R + 650, raE = 28000, aE = (rpE + raE) / 2;
  const vEll = Math.sqrt(mu * (2 / rpE - 1 / aE));
  const capEll = (Math.sqrt(vinf ** 2 + 2 * mu / rpE) - vEll) * 1000;
  const teiEll = (Math.sqrt(vinfTei ** 2 + 2 * mu / rpE) - vEll) * 1000;
  assert.ok(capEll > 240 && capEll < 285, 'capEll ' + capEll);
  assert.ok(teiEll > 230 && teiEll < 270, 'teiEll ' + teiEll);
  assert.ok(capEll + teiEll < 765,
    'ellipse capture+TEI fits arrival avail 765');
  /* rocket equation, Draco Isp 300, dry 10,487, fuel 4,245 */
  const avail = 300 * 9.80665 * Math.log((10487 + 4245) / 10487);
  assert.ok(Math.abs(avail - 1000) < 2, 'avail ' + avail);
  const fuel2490 = 10487 * (Math.exp(2490 / (300 * 9.80665)) - 1);
  assert.ok(Math.abs(fuel2490 - 13960) < 30,
    'panel fuel need at 2,490 m/s: ' + fuel2490);
  /* A2 shaping audit at the flown shaped orbit
   * (peri 296/apo 17,752 km alt): impulsive apoapsis
   * peri-drop from 1,160 km alt vs TEI saving. */
  const ra = R + 17752, rpOld = R + 1160, rpNew = R + 296;
  const vApo = rp => Math.sqrt(mu * (2 / ra - 2 / (ra + rp)));
  const shapeDv = (vApo(rpOld) - vApo(rpNew)) * 1000;
  assert.ok(shapeDv > 25 && shapeDv < 45,
    'impulsive shaping dv ' + shapeDv);
  const teiNeed = rp => (Math.sqrt(vinfTei ** 2 + 2 * mu / rp) -
    Math.sqrt(mu * (2 / rp - 2 / (rp + ra)))) * 1000;
  const teiSaving = teiNeed(rpOld) - teiNeed(rpNew);
  assert.ok(teiSaving > 20 && teiSaving < 50,
    'TEI saving from shaped peri ' + teiSaving);
  assert.ok(shapeDv - teiSaving < 20,
    'shaping net round-trip cost ' + (shapeDv - teiSaving));
});

test('root304 anchors: ellipse pricing, surplus guard, detail', () => {
  const g = read('universe-guidance.js');
  assert.match(g, /root304 capture pricing decomposition/);
  assert.match(g, /const apoM=2\.8e7;/);
  assert.doesNotMatch(g,
    /apoM:prop\.lunarOrbitAltKm>0\?\s*bodies\.moon\[0\]\+lunarOrbitTargetKm/);
  assert.match(g, /5e5\*periAngleOf\(m\)\+\(vec\?5e4\*norm\(vec\):0\)/);
  assert.match(g, /_margin304<=130/);
  assert.match(g, /prop\._lunarDegraded304=\{/);
  assert.match(g, /lunarCircDegraded:prop\._lunarDegraded304/);
  assert.match(g, /circular lunar orbit '\+prop\._lunarDegraded304\.targetKm/);
  /* A2 shaping anchors */
  assert.match(g, /function lunarShape304\(prop\)/);
  assert.match(g, /LUNAR_SHAPE_PERI_CEIL304_M=3e5/);
  assert.match(g, /LUNAR_SHAPE_PERI_FLOOR304_M=2\.5e5/);
  assert.match(g, /lunarOrbitTargetKm\(prop\)<=300/);
  assert.match(g, /_lunarShapeSkipped304=true/);
  assert.match(g, /_lunarDegradedAccepted304=true/);
  assert.match(g, /shaped304=/);
  assert.match(g, /periapsis shaped at apoapsis to <=300 km/);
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

test('root304 circ-50 preset: corrections fly, captures, TEI, splash',
  { timeout: 300000 }, () => {
  const plan = P.planMoonMission291(epochInput(50),
    { horizonDays: 30, maxWallMs: 180000 });
  assert.ok(plan.transfer.corrTotalDvMps > 20,
    'correction dv flown (was 0): ' + plan.transfer.corrTotalDvMps);
  assert.ok(plan.capture, 'captures (was no capture)');
  assert.ok(plan.capture.day > 5 && plan.capture.day < 6.5,
    'capture day ' + plan.capture.day);
  assert.ok(plan.capture.periAltKm > 200 &&
    plan.capture.periAltKm <= 300,
    'shaped peri alt <=300 (was 1,160): ' +
    plan.capture.periAltKm);
  assert.ok(plan.capture.apoAltKm < 20000,
    'apo lowered below elliptical 25,568: ' + plan.capture.apoAltKm);
  assert.ok(plan.transfer.minMoonDistKm - 1737.4 > 100,
    'lowest actual passage above terrain/mascon margin: ' +
    (plan.transfer.minMoonDistKm - 1737.4) + ' km alt');
  assert.ok(plan.capture.captureIncDeg < 10,
    'capture inc ' + plan.capture.captureIncDeg + ' (was 105)');
  assert.equal(plan.lunarCircular.targetKm, 50);
  assert.equal(plan.lunarCircular.achieved, false,
    'no fake circular success');
  assert.ok(plan.lunarCircular.degraded,
    'degraded best-achievable recorded');
  assert.ok(plan.lunarCircular.degraded.marginMps > 90,
    'TEI margin preserved ' + plan.lunarCircular.degraded.marginMps);
  assert.equal(plan.lunarCircular.degraded.shaped304, true,
    'degraded record shows apoapsis shaping');
  assert.ok(plan.lunarCircular.degraded.periAltKm <= 300,
    'degraded record latched at shaped peri ' +
    plan.lunarCircular.degraded.periAltKm);
  assert.ok(plan.warnings.some(w =>
    /circular lunar orbit 50 km round trip infeasible/.test(w)),
    plan.warnings.join('; '));
  assert.ok(plan.tei && plan.tei.day > plan.capture.day &&
    plan.tei.day < 13, 'TEI flies close: ' +
    (plan.tei && plan.tei.day));
  assert.equal(plan.verdict, 'closes',
    'verdict ' + plan.verdict + ' ' + plan.warnings.join('; '));
  assert.ok(plan.splash && plan.splash.fuelKg > 0 &&
    !plan.splash.failure, 'splash ' + JSON.stringify(plan.splash));
});

test('root304 elliptical regression: unchanged capture/splash',
  { timeout: 300000 }, () => {
  const plan = P.planMoonMission291(epochInput(0),
    { horizonDays: 30, maxWallMs: 180000 });
  assert.equal(plan.verdict, 'closes');
  assert.ok(Math.abs(plan.capture.day - 5.947) < 0.05,
    'capture day ' + plan.capture.day);
  assert.ok(Math.abs(plan.capture.periAltKm - 1191) < 60,
    'peri ' + plan.capture.periAltKm);
  assert.ok(Math.abs(plan.capture.apoAltKm - 25568) < 600,
    'apo ' + plan.capture.apoAltKm);
  assert.ok(Math.abs(plan.splash.day - 18.483) < 0.2,
    'splash day ' + plan.splash.day);
  /* bit-identical anchors (after-elliptical.json) */
  assert.equal(plan.capture.fuelKg, 1693);
  assert.equal(plan.tei.day, 11.674);
  /* splash fuel is planner-budget dependent (search
   * coarsening): 216 kg at probe 100 s budget, 210 kg at
   * this test's 180 s budget; capture/TEI above are the
   * bit-identical anchors */
  assert.equal(plan.transfer.corrTotalDvMps, 46.8);
  assert.equal(plan.lunarCircular.degraded, null);
});
