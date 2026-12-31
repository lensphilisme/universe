/* root290 LANE E: Moon loop guidance + recorder flight detail.
 * Headless numeric proof: root290-moon-loop/probe.mjs (real
 * SPICE ephemeris, moon211 fixture, kit 1683, S2 TLI, target
 * stays Moon so autopilot orbit-count arming is what flies).
 * Recorded phase table (orbits=3): TLI d0.00 usDv 2943 ->
 * phasing d0.00 (apo 122,867 km, plane 1.0->1.63 deg, dv 88)
 * -> final d26.94 (3 perigee burns 85.5+87.3+30) -> transfer
 * d36.80 (MCC total 19.3) -> arrival d40.34 -> capture
 * d42.04 peri 1,192 / apo 24,724 km, period 44.4 h, peri
 * speed 1,736 / apo 192 m/s, fuel 1,498 kg, dv 607 ->
 * 3 orbits counted -> return-wait d47.25 -> TEI armed
 * d48.87, burn d49.25 dv 299 -> entry d54.37 10,986 m/s
 * gamma -6.48, peak 6.5 g -> splash d54.38 6.8 m/s,
 * fuel 249 kg, shield 58%. Orbits=1: return-wait d43.46,
 * TEI d49.59 dv 307, splash d54.44 fuel 176 kg (return-wait
 * maintenance 35.5 m/s while the TEI window was shut; the
 * window, not the orbit count, sets splash day here).
 * This test pins the fast invariants behind that table:
 * choice parsing, periapsis counter arming, solver step caps,
 * and the recorder/provider field gap (guidance carries the
 * Moon-loop detail; the recorder snapshot drops it). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('root290 lunar orbit choice 1/3/6/custom parses, clamps 1..30', () => {
  assert.equal(P.parseLunarOrbitsBeforeReturn(1).count, 1);
  assert.equal(P.parseLunarOrbitsBeforeReturn('3').count, 3);
  assert.equal(P.parseLunarOrbitsBeforeReturn(6).count, 6);
  const c = P.parseLunarOrbitsBeforeReturn('custom', 4);
  assert.equal(c.count, 4); assert.equal(c.choice, 'custom');
  assert.equal(P.parseLunarOrbitsBeforeReturn('custom', 99).count, 30);
  assert.equal(P.parseLunarOrbitsBeforeReturn('custom', 0).count, 1);
  /* nothing published defaults to 1 (walkthrough default too) */
  assert.equal(P.parseLunarOrbitsBeforeReturn(undefined).count, 1);
});

test('root290 counter counts periapsis passages, arms return at choice', () => {
  const muM = P.bodies.moon[1], Rm = P.bodies.moon[0];
  const periM = Rm + 1192e3, apoM = Rm + 24724e3;
  const aM = (periM + apoM) / 2, epsM = -muM / (2 * aM);
  const periodS = 2 * Math.PI * Math.sqrt(aM ** 3 / muM);
  assert.ok(Math.abs(periodS / 3600 - 44.4) < 0.3,
    `capture period ${(periodS / 3600).toFixed(1)} h`);
  const prop = { dryKg: 10487, fuelKg: 1498, ispS: 300,
    guidancePhase: 'lunar-orbit', lunarOrbitsBeforeReturn: 3 };
  const sample = (elapsed, vrM, rM) => ({ elapsed, rM, vrM,
    vM: Math.sqrt(muM * (2 / rM - 1 / aM)), epsM, periM, apoM,
    eM: (apoM - periM) / (apoM + periM) });
  /* arm outbound at capture acceptance (flown: rM 21,071 km,
   * first periapsis 0.76 period later), then 3 periapsis
   * passages one period apart. NOTE edge: acceptance exactly
   * at apoapsis puts first periapsis at 0.5 period, inside
   * the 0.6-period anti-double-count guard, and that passage
   * is skipped — stay grows by one full orbit. */
  let live = P.updateLunarOrbitCounter(prop,
    sample(-0.26 * periodS, 0, apoM));
  assert.equal(live.target, 3); assert.equal(live.completed, 0);
  assert.ok(Math.abs(live.periAltKm - 1192) < 1);
  assert.ok(Math.abs(live.apoAltKm - 24724) < 1);
  assert.ok(Math.abs(live.periSpeedKmh / 3.6 - 1736) < 5);
  assert.ok(Math.abs(live.apoSpeedKmh / 3.6 - 192) < 5);
  for (let k = 1; k <= 3; k++) {
    const tPeri = k * periodS - periodS / 2;
    P.updateLunarOrbitCounter(prop, sample(tPeri - 600, -50, periM + 2e5));
    live = P.updateLunarOrbitCounter(prop, sample(tPeri, 50, periM + 2e5));
    assert.equal(live.completed, k, `passage ${k}`);
    assert.equal(live.armed, k === 3);
  }
  assert.equal(prop.returnToEarth, true);
  assert.equal(prop.guidancePhase, 'return-wait');
  assert.equal(prop._lunarReturnArmedByAutopilot, true);
});

test('root290 Return press / manual never gated by the count', () => {
  const muM = P.bodies.moon[1], Rm = P.bodies.moon[0];
  const periM = Rm + 1192e3, apoM = Rm + 24724e3;
  const aM = (periM + apoM) / 2, epsM = -muM / (2 * aM);
  const periodS = 2 * Math.PI * Math.sqrt(aM ** 3 / muM);
  const mk = extra => ({ dryKg: 10487, fuelKg: 1498, ispS: 300,
    guidancePhase: 'lunar-orbit', lunarOrbitsBeforeReturn: 1, ...extra });
  const sample = (elapsed, vrM) => ({ elapsed, rM: periM + 2e5, vrM,
    vM: 1700, epsM, periM, apoM, eM: 0.8 });
  const pressed = mk({ returnToEarth: true });
  P.updateLunarOrbitCounter(pressed, sample(0, -50));
  const liveP = P.updateLunarOrbitCounter(pressed, sample(periodS, 50));
  assert.equal(liveP.armed, false, 'press already owns return');
  const manual = mk({ manualGuidance: true });
  P.updateLunarOrbitCounter(manual, sample(0, -50));
  const liveM = P.updateLunarOrbitCounter(manual, sample(periodS, 50));
  assert.equal(liveM.completed, 1, 'manual still counts');
  assert.equal(liveM.armed, false, 'manual never auto-arms');
  assert.notEqual(manual.returnToEarth, true);
});

test('root290 solver step caps: LEO/perilune tight, phasing loose', () => {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const cap = (mu, r) => P.phaseErrorStepCapS(mu, r);
  assert.ok(Math.abs(cap(muE, 6623000) - 1.62) < 0.05, 'LEO 252 km');
  assert.ok(cap(muE, 1.292e8) > 250, 'phasing apoapsis ~293 s');
  assert.ok(Math.abs(cap(muM, 2.93e6) - 10.5) < 0.5, 'lunar perilune');
  assert.ok(cap(muM, 2.65e7) > 400, 'lunar apoapsis ~495 s');
  /* app fast ds (20 near Earth / 10 near Moon / 60 far) is
   * subdivided by these caps inside step(), never the reverse:
   * warp cannot coarsen guidance below the phase-error law. */
  const app = read('app.js');
  assert.match(app, /PT_FAST=\{budgetCap:86400,substeps:480,dsNearEarth:20,dsNearMoon:10,dsFar:60/);
});

test('root290 guidance carries Moon-loop detail the recorder drops', () => {
  const g = read('universe-guidance.js');
  /* guidance-side truth exists on prop */
  for (const f of ['_phaseAdjustMissKm', '_phaseAdjustCaptureAvailMps',
      '_corrTotalDv', '_captureTeiPrice', '_lunarOrbitLive',
      '_lunarOrbitsCompleted', '_teiDv', '_retDiag', 'ignitionPlaneDeg'])
    assert.ok(g.includes(f), `guidance carries ${f}`);
  /* recorder snapshot + app provider do not carry it: a Moon
   * flight log cannot show predicted miss, capture avail,
   * orbit count/target, lunar peri/apo/period/speed, MCC or
   * TLI burn detail. Lane C + provider must add these (see
   * root290-moon-loop/REPORT.md exact field list). */
  const rec = read('universe-flight-recorder.js');
  const app = read('app.js');
  for (const f of ['_phaseAdjustMissKm', '_lunarOrbitsCompleted',
      '_lunarOrbitLive', '_corrTotalDv'])
    assert.ok(!rec.includes(f) && !app.includes(f),
      `${f} still absent from recorder/provider (gap open)`);
});
