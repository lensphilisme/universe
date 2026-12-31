/* root292: wire planMoonMission291 into the Moon launch-window
 * choice via universe-planner-worker.js. Owner fault: window
 * recommended without propagating through lunar capture, flight
 * looped Earth phasing 13.3 d. Planner is async/cancellable/
 * cached, warnings only — Launch/Hold/Go never gated. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');
const plannerBlock = app.slice(
  app.indexOf('/* root292 planner:start'),
  app.indexOf('/* root292 planner:end */'));
assert.ok(plannerBlock.length > 1000, 'planner block present in app.js');

/* Evaluate the production planner block with the same plain-vector
 * helpers the solver section provides in app.js. */
function loadPlanner(extra = {}) {
  const sandbox = {
    console, setTimeout, clearTimeout, Map, JSON, Math,
    D2R: Math.PI / 180,
    LC_CAPE: { latDeg: 28.6084, lonDeg: -80.6043 },
    _lwNorm: v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); },
    _lwDot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    _lwCross: (a, b) => [a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    ...extra,
  };
  vm.createContext(sandbox);
  vm.runInContext(plannerBlock, sandbox);
  return sandbox;
}

test('root292 worker contract: revision importScripts, plan reply, bad message', () => {
  const src = read('universe-planner-worker.js');
  const loaded = [];
  const replies = [];
  const sandbox = { console, setTimeout, clearTimeout };
  sandbox.self = sandbox;
  sandbox.location = { search: '?v=2026-12-28-deep-local-275' };
  sandbox.importScripts = (...paths) => {
    for (const p of paths) {
      loaded.push(p);
      vm.runInContext(read(p.split('?')[0]), sandbox, { filename: p });
    }
  };
  sandbox.postMessage = m => replies.push(m);
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  assert.ok(loaded.length >= 2, 'worker importScripts physics+guidance');
  assert.ok(loaded.every(p => p.endsWith('?v=2026-12-28-deep-local-275')),
    'every import carries the revision query: ' + loaded.join(','));
  assert.ok(loaded.some(p => p.startsWith('universe-physics.js')));
  assert.ok(loaded.some(p => p.startsWith('universe-guidance.js')));
  assert.equal(typeof sandbox.UniversePhysics.planMoonMission291, 'function');

  /* Short horizon: same guidance integration, returns fast. */
  const muE = sandbox.UniversePhysics.bodies.earth[1];
  const Re = sandbox.UniversePhysics.bodies.earth[0];
  const R = Re + 252e3, vc = Math.sqrt(muE / R);
  sandbox.self.onmessage({ data: { type: 'plan', id: 7,
    input: {
      state: { p: [R, 0, 0], v: [0, vc, 0], elapsed: 0,
        propulsion: { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
          ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
          destinationId: 'moon', spacecraft: 'crew-dragon',
          heatShield: 'lunar', guidancePhase: 'upper-stage-tli-wait',
          lunarOrbitsBeforeReturn: 3,
          upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
            thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } } },
      earth: { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
        pole: [0, 0, 1], omega: [0, 0, 7.2921159e-5] },
      moon: { id: 'moon', p: [3.6e8, 0, 0], v: [0, 1022, 0] },
      epochMs: Date.UTC(2026, 11, 29) },
    opts: { horizonDays: 0.05 } } });
  assert.equal(replies.length, 1);
  assert.equal(replies[0].type, 'plan-result');
  assert.equal(replies[0].id, 7);
  assert.equal(replies[0].plan.ok, true);
  assert.match(replies[0].plan.moonModel, /kepler/i,
    'Kepler model labelled, no callback crossed the boundary');
  assert.equal(replies[0].plan.feasible, false,
    'short horizon honestly not feasible, warnings only');
  assert.ok(replies[0].plan.warnings.length >= 1);

  sandbox.self.onmessage({ data: { type: 'nope', id: 8 } });
  assert.equal(replies[1].type, 'plan-error');
  assert.equal(replies[1].id, 8);
});

test('root292 input construction: parking plane/alt, Earth-centred, flown propulsion', () => {
  const { lcPlanner292Input } = loadPlanner();
  const lat = 28.6084 * Math.PI / 180;
  /* Cape frame with up=+x, east=+y, north=+z (lat carried for az). */
  const deps = {
    frame: () => ({ up: [1, 0, 0], east: [0, 1, 0], north: [0, 0, 1], lat }),
    earthP: () => [1.5e11, 2e10, -3e10],
    earthV: () => [5000, 29000, 1000],
    moonP: () => [1.5e11 + 3.6e8, 2e10, -3e10],
    moonV: () => [5000, 29000 + 1022, 1000],
    omega: () => [0, -2.9e-5, 6.68e-5],
    num: (id, d) => ({ lcTargetInc: 28.6084, lcTargetAlt: 200,
      lcDragonFuel: 1683, lcPayload: 12519, lcReserve: 18,
      lcLunarOrbitsCustom: 3 })[id] ?? d,
    val: id => ({ lcHeatShield: 'lunar', lcSpacecraft: 'crew-dragon',
      lcLunarOrbit: '0', lcLunarOrbits: '3' })[id],
    fuelPlan: () => ({ spacecraft: 'crew-dragon', dryKg: 10487,
      fuelKg: 4245, onboardKg: 2562, ispS: 300, thrustN: 1600,
      shield: 'lunar' }),
    spacecraft: () => ({ thrusterCount: 4, thrustPerThrusterN: 400 }),
    vehicle: () => 'falcon-heavy',
    upperStageTli: () => true,
    architecture: o => {
      assert.equal(o.vehicle, 'falcon-heavy');
      assert.equal(o.kitKg, 1683);
      return { id: 'upper-stage-tli', preset: { reserveTPerCore: 18,
        kitKg: 1683, s2DryKg: 3900, s2ResidualKg: 25504,
        s2ThrustN: 981000, s2IspS: 348 } };
    },
    earthRadiusM: 6371000, earthMu: 3.986004418e14,
  };
  const epoch = Date.UTC(2026, 11, 29, 12);
  const built = lcPlanner292Input(epoch, { ms: epoch, planeDeg: 1.2 }, deps);
  assert.ok(built);
  const { input, meta } = built;
  assert.deepEqual([...input.earth.p], [0, 0, 0], 'Earth-centred frame');
  assert.deepEqual([...input.earth.v], [0, 0, 0]);
  assert.deepEqual([...input.moon.p], [3.6e8, 0, 0], 'Moon relative to Earth');
  assert.deepEqual([...input.moon.v], [0, 1022, 0]);
  const r = Math.hypot(...input.state.p);
  assert.ok(Math.abs(r - (6371000 + 200e3)) < 1, 'parking alt 200 km: ' + r);
  const vc = Math.sqrt(3.986004418e14 / r);
  assert.ok(Math.abs(Math.hypot(...input.state.v) - vc) < 0.01,
    'circular parking speed');
  const radialDot = input.state.p.reduce((a, x, i) =>
    a + x * input.state.v[i], 0);
  assert.ok(Math.abs(radialDot) < 1, 'velocity horizontal in parking plane');
  /* inc == Cape lat -> azimuth 90deg, vdir = east, ship normal =
   * up x east = +z = Moon normal here -> plane 0. */
  assert.ok(meta.planeDeg < 0.01, 'plane from assessment geometry: ' + meta.planeDeg);
  const prop = input.state.propulsion;
  assert.equal(prop.dryKg, 10487);
  assert.equal(prop.fuelKg, 4245);
  assert.equal(prop.onboardKg, 2562);
  assert.equal(prop.kitKg, 1683);
  assert.equal(prop.guidancePhase, 'upper-stage-tli-wait');
  assert.equal(prop.destinationId, 'moon');
  assert.equal(prop.lunarOrbitsBeforeReturn, '3');
  assert.equal(prop.upperStage.fuelKg, 25504);
  assert.equal(prop.upperStage.dryKg, 3900);
  assert.equal(prop.upperStage.thrustN, 981000);
  assert.equal(prop.massKg, 10487 + 4245 + 3900 + 25504);
  assert.equal(meta.architecture, 'upper-stage-tli');
  assert.equal(meta.warnings.length, 0, 'preset Reserve: no assumption warning');
  /* Key changes with epoch and with Reserve (cache correctness). */
  const later = lcPlanner292Input(epoch + 3600000, null, deps);
  assert.notEqual(later.key, built.key);
  const offReserve = lcPlanner292Input(epoch, null,
    { ...deps, num: (id, d) => id === 'lcReserve' ? 30 : deps.num(id, d) });
  assert.notEqual(offReserve.key, built.key);
  assert.ok(offReserve.meta.warnings.some(w => /Reserve 30/.test(w)),
    'off-preset Reserve warned, preset residual labelled');
  /* Dragon-alone: no upper stage, no TLI-wait phase. */
  const alone = lcPlanner292Input(epoch, null,
    { ...deps, upperStageTli: () => false,
      architecture: () => ({ id: 'dragon-alone', preset: null }) });
  assert.equal(alone.input.state.propulsion.upperStage, undefined);
  assert.equal(alone.input.state.propulsion.guidancePhase, undefined);
  assert.equal(alone.meta.architecture, 'dragon-alone');
  /* Missing ephemeris -> null, UI shows unavailable, never throws. */
  assert.equal(lcPlanner292Input(epoch, null,
    { ...deps, moonP: () => null }), null);
});

test('root292 lines: direct verdict, capture/TEI/splash, model label; phasing honest', () => {
  const { lcPlanner292Lines } = loadPlanner();
  const direct = lcPlanner292Lines({
    ok: true, feasible: true,
    moonModel: 'kepler-predictor (same as guidance search)',
    parking: { orbits: 0.65 },
    tli: { atS: 3620, planeDeg: 1.11, leadDeg: 117, leadTargetDeg: 116,
      directTli: true },
    capture: { day: 4.72, periAltKm: 1131, apoAltKm: 25875,
      captureIncDeg: 2.16, teiMarginMps: 184 },
    tei: { day: 13.51 }, splash: { day: 18.3, fuelKg: 423 },
    phases: [{ phase: 'final' }], warnings: [],
  }, { s2ResidualKg: 25504, presetReserveT: 18, warnings: [] }).join('\n');
  assert.match(direct, /Direct departure/);
  assert.match(direct, /parking wait 0\.65 orbits/);
  assert.match(direct, /Capture day 4\.7: peri 1,131 km \/ apo 25,875 km, inc 2\.2°, TEI margin \+184 m\/s/);
  assert.match(direct, /TEI day 13\.5 · splash day 18\.3, fuel 423 kg/);
  assert.match(direct, /Kepler predictor \(not SPICE\)/);
  assert.match(direct, /stage-2 residual 25,504 kg = measured preset/);
  assert.match(direct, /Warnings only — physics decides/);

  const phasing = lcPlanner292Lines({
    ok: true, feasible: false, moonModel: 'kepler-predictor',
    parking: { orbits: 2.5 },
    tli: { atS: 20000, planeDeg: 20, leadDeg: 40, leadTargetDeg: 116,
      directTli: false },
    capture: null, tei: null, splash: null,
    phases: [{ phase: 'phasing' }],
    warnings: ['no lunar capture within 90 d horizon'],
  }, { warnings: [] }).join('\n');
  assert.match(phasing, /Phasing departure/);
  assert.match(phasing, /plan does NOT close — warnings only/);
  assert.match(phasing, /No lunar capture/);
  assert.match(phasing, /⚠ no lunar capture/);
});

test('root292 runner: supersede terminates, cache hits, timeout/cancel honest', async () => {
  const { lcPlanner292Runner } = loadPlanner();
  const made = [];
  const factory = () => {
    const w = { terminated: false, sent: null,
      postMessage(m) { this.sent = m; },
      terminate() { this.terminated = true; } };
    made.push(w); return w;
  };
  const runner = lcPlanner292Runner(factory, 40);
  const states = [];
  runner.request('now', { input: {}, opts: {} }, s => states.push(s));
  assert.equal(states.at(-1).state, 'running');
  /* Mode flip supersedes: busy worker terminated, new one spawned. */
  runner.request('hold', { input: {}, opts: {} }, s => states.push(s));
  assert.equal(made.length, 2);
  assert.equal(made[0].terminated, true, 'superseded worker terminated');
  /* Stale reply from the killed worker is ignored. */
  made[0].onmessage({ data: { type: 'plan-result',
    id: made[0].sent.id, plan: { feasible: true } } });
  assert.equal(states.filter(s => s.state === 'result').length, 0);
  /* Live reply lands, infeasible plan still delivered (warnings only). */
  made[1].onmessage({ data: { type: 'plan-result',
    id: made[1].sent.id, plan: { feasible: false, warnings: ['x'] } } });
  assert.equal(states.at(-1).state, 'result');
  assert.equal(states.at(-1).plan.feasible, false);
  /* Cache: same key, no new worker. */
  runner.request('hold', { input: {}, opts: {} }, s => states.push(s));
  assert.equal(made.length, 2, 'cached key spawns no worker');
  assert.equal(states.at(-1).cached, true);
  /* Timeout -> unavailable + terminate, never a hang. */
  const timed = [];
  runner.request('slow', { input: {}, opts: {} }, s => timed.push(s));
  await new Promise(r => setTimeout(r, 90));
  assert.equal(timed.at(-1).state, 'unavailable');
  assert.match(timed.at(-1).error, /timed out/);
  assert.equal(made.at(-1).terminated, true);
  /* Cancel: no callback after, worker terminated. */
  const cancelled = [];
  runner.request('gone', { input: {}, opts: {} }, s => cancelled.push(s));
  const busy = made.at(-1);
  runner.cancel();
  assert.equal(busy.terminated, true);
  busy.onmessage({ data: { type: 'plan-result',
    id: busy.sent.id, plan: { feasible: true } } });
  assert.equal(cancelled.filter(s => s.state === 'result').length, 0);
  /* Worker construction failure -> unavailable, never throws. */
  const broken = lcPlanner292Runner(() => { throw Error('no worker'); }, 40);
  const errs = [];
  broken.request('k', { input: {}, opts: {} }, s => errs.push(s));
  assert.equal(errs.at(-1).state, 'unavailable');
});

test('root292 UI wiring anchors: Details, recorder, no gating, Observation clean', () => {
  assert.match(app, /id="lcWindowPlannerText"/, 'planner line inside Details');
  assert.match(app, /Planner: flying full trajectory…/);
  assert.match(app, /versionedUrl\(\s*'universe-planner-worker\.js'/,
    'worker spawned versioned like the flight worker');
  assert.match(app, /'launch-window-planner'/, 'recorder event wired');
  assert.match(app, /captureDay:st\.plan\.capture\?st\.plan\.capture\.day:null/);
  assert.match(app, /splashDay:st\.plan\.splash\?st\.plan\.splash\.day:null/);
  assert.match(app, /warnings:\(st\.plan\.warnings\|\|\[\]\)\.length/);
  assert.match(app, /if\(!lcWindowHolding\)syncPlanner292\(\)/,
    'hold tick cannot supersede the planner');
  /* Go/Now/Hold never gated on planner state: the Go handler only
   * cancels the planner, it never reads a plan/feasible flag. */
  const go = app.slice(app.indexOf('btnGo.onclick=()=>{'));
  const goBlock = go.slice(0, go.indexOf('tick();'));
  assert.match(goBlock, /cancelPlanner292\(\)/);
  assert.doesNotMatch(goBlock, /feasible|plannerKey|st\.plan/,
    'Go handler reads no planner verdict');
  assert.doesNotMatch(app, /btnGo\.disabled=true;[^}]*planner/,
    'planner never disables Go');
  /* Planner block lives inside the simulation world marker. */
  const marker = app.lastIndexOf('/*@world:simulation',
    app.indexOf('/* root292 planner:start'));
  const endMarker = app.indexOf('/*@/world*/',
    app.indexOf('/* root292 planner:end */'));
  assert.ok(marker > 0 && endMarker > app.indexOf('function lcShowWindowChoice'),
    'planner + window choice inside simulation marker');
  const obs = read('observation-app.js');
  assert.doesNotMatch(obs, /lcPlanner292|universe-planner-worker|launch-window-planner/,
    'Observation ships no planner code');
  const sim = read('simulation-app.js');
  assert.match(sim, /lcPlanner292Input/, 'Simulation bundle carries planner');
  const build = read('tools/build-entries.mjs');
  assert.match(build, /'universe-planner-worker\.js': \['simulation'\]/,
    'worker manifest simulation-only');
  assert.equal(fs.readdirSync(new URL('../gen', import.meta.url)).length, 69,
    'gen stays 69');
  assert.match(read('universe-build.js'), /deep-local-275/, 'stamp stays 275');
});

/* root293 planner speed: adaptive post-capture guidance polling +
 * coast-skip. Pre-capture dt law is the proven root291 law
 * (cadence-sensitive correction searches); post-capture polls
 * scale with dynamical timescale and pure-coast stretches fly
 * P.coast between polls. */
async function loadPhysics293() {
  await import('../universe-spine.js');
  await import('../universe-physics.js');
  return globalThis.UniversePhysics;
}
function synthInput293(P, planeDeg, orbits) {
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0];
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    pole: [0, 0, 1], omega: [0, 0, 7.2921159e-5] };
  const moon = { id: 'moon', p: [3.6e8, 0, 0], v: [0, 1022, 0] };
  const tilt = planeDeg * Math.PI / 180;
  const R = Re + 252e3, vc = Math.sqrt(muE / R);
  const s = P.start([R, 0, 0],
    [0, vc * Math.cos(tilt), vc * Math.sin(tilt)]);
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'upper-stage-tli-wait',
    lunarOrbitsBeforeReturn: orbits,
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  return { state: s, earth, moon, epochMs: Date.UTC(2026, 11, 29, 12) };
}

test('root293 SPICE fixture: plan-3 accuracy at adaptive speed', async () => {
  const P = await loadPhysics293();
  const rows = JSON.parse(read('assets/data/spice/spice-moon.json')).rows;
  const JD0 = Date.UTC(2026, 11, 26, 4, 36, 0) / 86400000 +
    2440587.5 + 660 / 86400;
  const moonAt = (t) => {
    const jd = JD0 + t / 86400;
    let lo = 0, hi = rows.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1;
      if (rows[m][0] <= jd) lo = m; else hi = m; }
    const a = rows[lo], b = rows[lo + 1];
    const dt = (b[0] - a[0]) * 86400, f = (jd - a[0]) / (b[0] - a[0]);
    const f2 = f * f, f3 = f2 * f;
    const h00 = 2 * f3 - 3 * f2 + 1, h10 = (f3 - 2 * f2 + f) * dt,
      h01 = -2 * f3 + 3 * f2, h11 = (f3 - f2) * dt;
    const d00 = (6 * f2 - 6 * f) / dt, d10 = 3 * f2 - 4 * f + 1,
      d01 = (-6 * f2 + 6 * f) / dt, d11 = 3 * f2 - 2 * f;
    const p = [], v = [];
    for (let i = 0; i < 3; i++) {
      p.push((h00 * a[1 + i] + h10 * a[4 + i] + h01 * b[1 + i] +
        h11 * b[4 + i]) * 1000);
      v.push((d00 * a[1 + i] + d10 * a[4 + i] + d01 * b[1 + i] +
        d11 * b[4 + i]) * 1000);
    }
    return { id: 'moon', p, v };
  };
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0];
  const eps = 23.4392811 * Math.PI / 180;
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    pole: [0, -Math.sin(eps), Math.cos(eps)],
    omega: [0, -Math.sin(eps) * 7.2921159e-5,
      Math.cos(eps) * 7.2921159e-5] };
  const m0 = moonAt(0);
  const mn = P.unit(P.cross(m0.p, m0.v)), u = P.unit(m0.p);
  const tilt = Math.PI / 180, uxmn = P.cross(u, mn);
  const sn = P.add(P.mul(mn, Math.cos(tilt)),
    P.mul(uxmn, Math.sin(tilt)));
  const e2 = P.cross(sn, u), R = Re + 252e3, vc = Math.sqrt(muE / R);
  const s = P.start(P.mul(u, R), P.mul(e2, vc));
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'upper-stage-tli-wait', _directLeadBiasDeg: 0,
    lunarOrbitsBeforeReturn: 3,
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  const plan = P.planMoonMission291(
    { state: s, earth, moon: m0, moonAt,
      epochMs: Date.UTC(2026, 11, 26, 4, 47, 0) },
    { horizonDays: 90 });
  /* root291-moon/plan-3.json: capture d4.722 peri1131 apo25875
   * inc2.16 TEI margin183.9 splash d18.299 fuel423 */
  assert.equal(plan.feasible, true);
  assert.ok(Math.abs(plan.capture.day - 4.722) <= 0.1,
    'capture day ' + plan.capture.day);
  assert.ok(Math.abs(plan.capture.periAltKm - 1131) <= 114,
    'peri ' + plan.capture.periAltKm);
  assert.ok(Math.abs(plan.capture.apoAltKm - 25875) <= 2588,
    'apo ' + plan.capture.apoAltKm);
  assert.ok(Math.abs(plan.capture.captureIncDeg - 2.16) <= 0.5,
    'inc ' + plan.capture.captureIncDeg);
  assert.ok(plan.capture.teiMarginMps > 150,
    'TEI margin ' + plan.capture.teiMarginMps);
  assert.ok(Math.abs(plan.splash.day - 18.299) <= 0.2,
    'splash day ' + plan.splash.day);
  assert.ok(Math.abs(plan.splash.fuelKg - 423) <= 60,
    'splash fuel ' + plan.splash.fuelKg);
  assert.ok(plan.wallMs < 60000, 'wall ' + plan.wallMs + ' ms');
  assert.ok(plan.steps < 40000,
    'steps ' + plan.steps + ' (was 100049 pre-root293)');
  assert.ok(plan.coastSkips > 1000, 'coast-skip engaged');
});

test('root293 direct synth + bad plane: complete fast, honest', async () => {
  const P = await loadPhysics293();
  const direct = P.planMoonMission291(synthInput293(P, 0, 1),
    { horizonDays: 90 });
  assert.equal(direct.feasible, true,
    'direct feasible: ' + JSON.stringify(direct.warnings));
  assert.ok(direct.capture && direct.tei && direct.splash);
  assert.ok(direct.wallMs < 60000, 'direct wall ' + direct.wallMs);
  const bad = P.planMoonMission291(synthInput293(P, 20, 1),
    { horizonDays: 90 });
  assert.equal(bad.feasible, false);
  assert.equal(bad.capture, null);
  assert.ok(bad.warnings.some(w => /no lunar capture/.test(w)),
    'bad plane warns: ' + bad.warnings.join('; '));
  assert.ok(bad.wallMs < 60000, 'bad-plane wall ' + bad.wallMs);
});

test('root293 wall budget: incomplete plan warns, never hangs', async () => {
  const P = await loadPhysics293();
  const plan = P.planMoonMission291(synthInput293(P, 0, 3),
    { horizonDays: 90, maxWallMs: 50 });
  assert.equal(plan.wallBudgetHit, true);
  assert.equal(plan.feasible, false);
  assert.ok(plan.warnings.some(w => /wall budget/.test(w)),
    plan.warnings.join('; '));
  assert.ok(plan.wallMs < 30000, 'budget wall ' + plan.wallMs);
});

test('root293 timeout anchors: worker budget + 120 s UI bound', () => {
  assert.match(read('universe-planner-worker.js'),
    /maxWallMs:100000/, 'worker passes honest wall budget');
  assert.match(app, /'universe-planner-worker\.js',location\.href\)\),120000\)/,
    'UI timeout shortened to proven bound');
});

/* root294 planner closure speed: guidance searches are ~79% of
 * planner wall on starved-TEI geometry (root293-proof run2
 * class: hold/direct, capture ~d6, TEI window starved, 100 s
 * worker budget hit at day 11.2). Planner is anytime: exact
 * search sampling first, cadences coarsened in its own clone
 * only past 10/25/45% of the wall budget, warned in plan. */
function starvedInput294(P) {
  /* Moon 387,147 km (run2), speed 0.96x circular (eccentric
   * class), parking 200 km, plane 1.0 deg, 1 lunar orbit.
   * Exact plan: capture d7.301 peri263 apo26165 inc7.27
   * margin185, TEI d34.996, splash d86.452, ~36 s wall
   * load-inflated headless (searches 79%). */
  const muE = P.bodies.earth[1], Re = P.bodies.earth[0];
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    pole: [0, 0, 1], omega: [0, 0, 7.2921159e-5] };
  const moonDist = 387147e3;
  const moon = { id: 'moon', p: [moonDist, 0, 0],
    v: [0, Math.sqrt(muE / moonDist) * 0.96, 0] };
  const tilt = Math.PI / 180, R = Re + 200e3;
  const vc = Math.sqrt(muE / R);
  const s = P.start([R, 0, 0],
    [0, vc * Math.cos(tilt), vc * Math.sin(tilt)]);
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    onboardKg: 2562, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0, destinationId: 'moon',
    spacecraft: 'crew-dragon', shieldId: 'lunar',
    heatShield: 'lunar', guidancePhase: 'upper-stage-tli-wait',
    lunarOrbitsBeforeReturn: '1', lunarOrbitsCustom: 3,
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  return { state: s, earth, moon,
    epochMs: Date.UTC(2026, 11, 31, 4, 15) };
}

test('root294 exact inside budget: no coarsening, root293 plan', async () => {
  const P = await loadPhysics293();
  const plan = P.planMoonMission291(synthInput293(P, 0, 1),
    { horizonDays: 90, maxWallMs: 100000 });
  assert.equal(plan.feasible, true);
  assert.equal(plan.searchStretch, 1,
    'closes inside 10% of worker budget: exact sampling');
  assert.ok(!plan.warnings.some(w => /coarsened/.test(w)),
    plan.warnings.join('; '));
});

test('root294 starved TEI reached coarsened, capture held, warned', async () => {
  const P = await loadPhysics293();
  /* 20 s budget = worker 100 s at 5x slowdown; exact
   * sampling needs ~36 s load-inflated headless and hits
   * the budget in return-wait with no TEI (run2 fault).
   * Coarsened plan must reach TEI inside budget with
   * capture held to plan-3-class tolerance and the
   * coarsening warned, never silent. Splash on this
   * marginal geometry (exact splash d86, fuel 2 kg) is
   * not asserted: coarsened return sampling can lose
   * that corridor, disclosed in root294 REPORT. */
  const plan = P.planMoonMission291(starvedInput294(P),
    { horizonDays: 90, maxWallMs: 20000 });
  assert.ok(plan.tei, 'TEI reached inside budget: ' +
    plan.warnings.join('; '));
  assert.ok(plan.searchStretch > 1, 'coarsening engaged');
  assert.ok(plan.warnings.some(w => /coarsened/.test(w)),
    'coarsening warned: ' + plan.warnings.join('; '));
  assert.ok(Math.abs(plan.capture.day - 7.301) <= 0.1,
    'capture day held: ' + plan.capture.day);
  assert.ok(Math.abs(plan.capture.apoAltKm - 26165) <= 2617,
    'capture apo held: ' + plan.capture.apoAltKm);
  assert.ok(plan.wallMs < 25000, 'wall bounded: ' + plan.wallMs);
});
