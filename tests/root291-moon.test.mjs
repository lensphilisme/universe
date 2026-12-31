/* root291 Moon direct departure + exact flight detail.
 * Root cause (root290 probe): S2 ignition gated plane/node only,
 * never Moon phase -> phasing ellipse apo 122,867 km -> 27 d
 * phasing + 10 d split final burns -> capture d42. Direct:
 * plane<=2.9deg waits in parking for Moon lead = pi-n*tTransfer,
 * S2 + continuous Dragon final burn one outbound leg; inclined
 * planes keep proven phasing alignment. Full-loop numbers:
 * root291-moon/REPORT.md + probe-direct*.json (headless). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;
import Recorder from '../universe-flight-recorder.js';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('root291 counter: apoapsis-armed first periapsis counts, circular guard kept', () => {
  const muM = P.bodies.moon[1], Rm = P.bodies.moon[0];
  const periM = Rm + 1192e3, apoM = Rm + 24724e3;
  const aM = (periM + apoM) / 2, epsM = -muM / (2 * aM);
  const periodS = 2 * Math.PI * Math.sqrt(aM ** 3 / muM);
  const mk = (peri, apo) => {
    const a = (peri + apo) / 2;
    return { prop: { dryKg: 10487, fuelKg: 1498, ispS: 300,
        guidancePhase: 'lunar-orbit', lunarOrbitsBeforeReturn: 3 },
      sample: (elapsed, vrM, rM) => ({ elapsed, rM, vrM,
        vM: Math.sqrt(muM * (2 / rM - 1 / a)), epsM: -muM / (2 * a),
        periM: peri, apoM: apo, eM: (apo - peri) / (apo + peri) }) };
  };
  /* armed exactly at apoapsis: first periapsis at 0.5 period */
  let { prop, sample } = mk(periM, apoM);
  P.updateLunarOrbitCounter(prop, sample(0, -10, apoM));
  P.updateLunarOrbitCounter(prop, sample(0.5 * periodS - 60, -10, periM * 1.1));
  let live = P.updateLunarOrbitCounter(prop, sample(0.5 * periodS, 10, periM * 1.1));
  assert.equal(live.completed, 1, 'apoapsis-armed first passage counted');
  /* near-circular: 0.5-period wobble must NOT count (0.6 guard) */
  ({ prop, sample } = mk(Rm + 100e3, Rm + 120e3));
  const aC = Rm + 110e3, pC = 2 * Math.PI * Math.sqrt(aC ** 3 / muM);
  P.updateLunarOrbitCounter(prop, sample(0, -1, Rm + 120e3));
  P.updateLunarOrbitCounter(prop, sample(0.5 * pC - 10, -1, Rm + 105e3));
  live = P.updateLunarOrbitCounter(prop, sample(0.5 * pC, 1, Rm + 105e3));
  assert.equal(live.completed, 0, 'circular wobble inside guard not counted');
});

test('root291 flight detail: avail always, body-labelled, stale pred, burn latch', () => {
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0];
  const earth = { id: 'earth', p: [0,0,0], v: [0,0,0] };
  const moon = { id: 'moon', p: [3.6e8,0,0], v: [0,1022,0] };
  const R = Re + 252e3, vc = Math.sqrt(muE / R);
  const s = { p: [R,0,0], v: [0,vc,0], elapsed: 1000,
    propulsion: { dryKg: 10487, fuelKg: 4245, ispS: 300,
      usedDeltaVMps: 10, guidancePhase: 'transfer',
      _planeAngleDeg: 1.1, _phaseAdjustMissKm: 14210,
      _phaseAdjustAsOfS: 500, _phaseAdjustAsOfPhase: 'phasing',
      _phaseAdjustCaptureAvailMps: 403, _corrTotalDv: 19.3,
      _lastCorrDvMps: 16.3, _lunarOrbitsTarget: 3,
      _lunarOrbitsCompleted: 0,
      upperStage: { attached: false, dryKg: 3900, fuelKg: 0,
        usedDvMps: 2943, ignitionPlaneDeg: 1.0,
        ignitionLeadDeg: 114, parkingPeriAltKm: 252,
        parkingApoAltKm: 252 } } };
  let d = P.updateFlightDetail291(s, earth, moon, [1e6,0,0]);
  assert.ok(d.availDvMps > 900, `avail always ${d.availDvMps}`);
  assert.equal(d.predMissKm, null, 'stale miss not live in transfer');
  assert.equal(d.predMissStaleKm, 14210);
  assert.equal(d.predMissAsOfS, 500);
  assert.equal(d.missionPeriBody, 'earth');
  assert.ok(Math.abs(d.earthPeriAltKm - 252) < 5);
  assert.equal(d.usUsedDvMps, 2943);
  assert.equal(d.corrTotalDvMps, 19.3);
  assert.equal(d.burning, true);
  s.elapsed = 1600; s.propulsion.usedDeltaVMps = 75;
  s.propulsion.fuelKg = 4000;
  d = P.updateFlightDetail291(s, earth, moon, [0,0,0]);
  assert.equal(d.lastBurn.phase, 'transfer');
  assert.equal(d.lastBurn.dvMps, 65);
  assert.equal(d.lastBurn.fuelStartKg, 4245);
  assert.equal(d.burnCount, 1);
});

test('root291 recorder: detail291 summary + MOON291 line + phasing warn', () => {
  const detail = { availDvMps: 403, directTli: false,
    tliIgnitionPlaneDeg: 1.1, usUsedDvMps: 2943,
    predMissKm: 14210, predMissAsOfS: 1000,
    predCaptureAvailMps: 403, corrTotalDvMps: 19.3,
    lunarTarget: 3, lunarCompleted: 1, captureIncDeg: 1.2,
    teiNeedMps: 263, teiMarginMps: 110, returnArmedBy: 'autopilot',
    earthPeriAltKm: 254, earthApoAltKm: 115000, missionPeriBody: 'earth',
    lastBurn: { startS: 900, endS: 1500, phase: 'final', dvMps: 85,
      fuelStartKg: 3811, fuelEndKg: 3550, moonDistKm: 360000 },
    bogusKey: 123, tliWaitWarning: null };
  const state = { phase: 'sim', warp: 100, fps: 10, programs: 200,
    camera: {}, residency: {},
    mission: { t: 13.3 * 86400, phase: 'phasing', altKm: 50000 },
    guidance: { phase: 'phasing', elapsedS: 13.3 * 86400,
      fuelKg: 3811, apoAltKm: 115000, planeDeg: 1.1,
      moonDistKm: 350000, usedDvMps: 88, detail291: detail } };
  const out = Recorder.summarizeState(state);
  assert.equal(out.guidance.detail291.predMissKm, 14210);
  assert.equal(out.guidance.detail291.lastBurn.dvMps, 85);
  assert.ok(!('bogusKey' in out.guidance.detail291));
  assert.ok(!('tliWaitWarning' in out.guidance.detail291));
  const store = new Map(); let now = 0;
  const rec = Recorder.createFlightRecorder({
    storage: { getItem: k => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v)) },
    now: () => now, wallNow: () => 1765570000000 + now,
    setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {} });
  rec.start('simulation', {});
  let st = JSON.parse(JSON.stringify(state));
  st.mission.t = 0; st.guidance.elapsedS = 0;
  rec.setProvider(() => st); rec.snapshot('manual');
  now += 6000; st = state; rec.snapshot('manual');
  const text = rec.currentLog();
  assert.ok(/MOON291:/.test(text), 'MOON291 line present');
  assert.ok(/moon-phasing-loop/.test(text), 'phasing loop warned');
  assert.ok(/burns=final@900-1500s:85/.test(text), 'burn latch in MOON291 line: '+text.slice(text.indexOf('MOON291'),text.indexOf('MOON291')+700));
});

test('root291 provider/guidance anchors: direct gate, detail forward', () => {
  const g = read('universe-guidance.js'), app = read('app.js');
  assert.ok(g.includes('_directLeadTargetDeg'));
  assert.ok(g.includes("prop.guidancePhase='final';\n    prop._directFinal=true"));
  assert.ok(g.includes('updateFlightDetail291'));
  assert.ok(app.includes('detail291:p._flight291||null'));
  assert.ok(app.includes('root291 avail always'));
});

test('root291 planner flies same guidance: direct TLI window + warnings only', () => {
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0];
  const earth = { id:'earth', p:[0,0,0], v:[0,0,0],
    pole:[0,0,1], omega:[0,0,7.2921159e-5] };
  const moon = { id:'moon', p:[3.53344e8,0,0], v:[0,1022,0] };
  const R = Re + 252e3, vc = Math.sqrt(muE / R);
  const s = P.start([R,0,0],[0,vc,0]);
  s.propulsion = { dryKg:10487, fuelKg:4245, kitKg:1683, ispS:300,
    thrustN:1600, usedDeltaVMps:0, destinationId:'moon',
    spacecraft:'crew-dragon', heatShield:'lunar',
    guidancePhase:'upper-stage-tli-wait', lunarOrbitsBeforeReturn:3,
    upperStage:{ attached:true, dryKg:3900, fuelKg:25504,
      thrustN:981000, ispS:348, usedDvMps:0, burnedKg:0 } };
  const plan = P.planMoonMission291(
    { state:s, earth, moon, epochMs:Date.UTC(2026,11,26,4,47,0) },
    { horizonDays:0.2 });
  assert.equal(plan.ok, true);
  assert.equal(plan.moonModel,
    'kepler-predictor (same as guidance search)');
  assert.ok(plan.tli, 'TLI inside first parking orbits');
  assert.equal(plan.tli.directTli, true);
  assert.ok(plan.parking.orbits < 1.5,
    `parking wait ${plan.parking.orbits} orbits`);
  assert.ok(Math.abs(plan.tli.leadDeg - plan.tli.leadTargetDeg) < 3,
    `lead ${plan.tli.leadDeg} vs target ${plan.tli.leadTargetDeg}`);
  assert.ok(Array.isArray(plan.warnings), 'warnings only, never blocks');
  assert.equal(s.propulsion.fuelKg, 4245, 'planner clones, live state untouched');
});
