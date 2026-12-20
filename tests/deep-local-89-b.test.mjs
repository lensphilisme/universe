/* deep-local-89 tranche B (local only, headless).
 * Ranked gaps fixed:
 * 1. Return phase-aware arming (transfer/Mars): return pressed
 *    during transfer / Mars cruise / Mars orbit arms
 *    return-transfer / return-mars, never Earth deorbit, never
 *    a no-op; guidance self-arms from stale phases too.
 * 2. TEI re-click timer rebase: Earth re-click (elapsed reset)
 *    preserves TEI wait/correction timer ages exactly.
 * 3. Terminal-count identity capture (mission creation reads
 *    the capture, one fuel/mass plan; stale cues cannot command
 *    a superseded launch), separation-watch single predicate
 *    at every handoff site, manual stage vs abort separation
 *    distinct correct paths (sep/ses-coast expedite, orbit
 *    abort separates, ascent abort escapes).
 * Owner preset exact: Heavy, capsule 12,519 kg, kit 24,938 +
 * 2,562 onboard = 27,500 total, lunar shield, Reserve 30,
 * flown 37,987 kg. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';
import Falcon from '../universe-falcon.js';

const require = createRequire(import.meta.url);
const P = globalThis.UniversePhysics;
const Vehicles = require('../universe-vehicles.js');
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

const muE = P.bodies.earth[1], RE = P.bodies.earth[0], AU = P.AU;
const muS = P.bodies.sun[1];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE };
const moonFar = { id: 'moon', p: [-384400000, 0, 0], v: [0, -1022, 0],
  mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
function ship(p, v, prop) {
  const s = P.start(p, v);
  s.propulsion = Object.assign({ dryKg: 10487, fuelKg: 20000, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0 }, prop);
  return s;
}
function run(s, steps, dt, pts, target) {
  for (let i = 0; i < steps; i++)
    P.step(s, dt, target, pts, P.G0, 30000);
  return s.propulsion;
}

test('owner preset exact stays clean', () => {
  const owner = Vehicles.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(owner.flownMassKg, 37987);
  assert.equal(owner.fuelKg, 27500); /* 24,938 kit + 2,562 onboard */
  assert.equal(owner.dryKg, 10487);
  assert.equal(owner.belowDryFloor, false);
  assert.equal(owner.capsuleWarning, null);
});

test('1 returnPhaseFor arms by phase, re-press preserves', () => {
  const f = P.returnPhaseFor;
  assert.equal(f('transfer', 'moon'), 'return-transfer');
  assert.equal(f('mars-cruise', 'mars'), 'return-mars');
  assert.equal(f('mars-arrival', 'mars'), 'return-mars');
  assert.equal(f('mars-orbit', 'mars'), 'return-mars');
  assert.equal(f('mars-wait', 'mars'), 'return-deorbit');
  assert.equal(f('mars-departure', 'mars'), 'return-deorbit');
  assert.equal(f('lunar-orbit', 'moon'), 'return-wait');
  assert.equal(f('arrival', 'moon'), 'return-wait');
  assert.equal(f('departure', 'moon'), 'return-deorbit');
  assert.equal(f('phasing', 'moon'), 'return-deorbit');
  assert.equal(f('coast-dry', 'mars'), 'return-mars');
  assert.equal(f(null, 'earth'), 'return-deorbit');
  for (const p of ['return-wait', 'return-tei-armed', 'return-tei',
    'return-transfer', 'return-mars', 'return-coast',
    'return-correction', 'return-deorbit', 'earth-entry'])
    assert.equal(f(p, 'mars'), p, `re-press must not reset ${p}`);
  /* app routes both return press and Earth re-click through it */
  assert.match(app, /UniversePhysics\.returnPhaseFor\(_gp,/);
  assert.match(app, /UniversePhysics\.returnPhaseFor\(initial\.propulsion\.guidancePhase/);
});

/* Transfer ellipse: perigee 200 km alt, apoapsis at the Moon. */
const rpT = RE + 200000, raT = 384400000, aT = (rpT + raT) / 2;
function transferState(r, inbound) {
  const v = Math.sqrt(muE * (2 / r - 1 / aT));
  const e = (raT - rpT) / (raT + rpT);
  const vt = Math.sqrt(muE * aT * (1 - e * e)) / r;
  const vr = Math.sqrt(Math.max(0, v * v - vt * vt)) * (inbound ? -1 : 1);
  return { p: [r, 0, 0], v: [vr, vt, 0] };
}

test('1 transfer abort inbound coasts, apoapsis burns to entry perigee', () => {
  /* Inbound leg: old return-deorbit burned retrograde the whole
   * way in (vr<200 gate). Return-transfer coasts to perigee /
   * next apoapsis instead — no burn, phase armed, not a no-op. */
  let st = transferState(2e8, true);
  let s = ship(st.p, st.v, { destinationId: 'moon',
    returnToEarth: true, guidancePhase: 'transfer' });
  let pr = run(s, 20, 5, [earth, moonFar], { p: earth.p, v: earth.v });
  assert.equal(pr.guidancePhase, 'return-transfer');
  assert.equal(pr.usedDeltaVMps, 0, 'inbound coast, no wasteful burn');
  /* Outbound mid-leg also coasts (burn only near apoapsis). */
  st = transferState(2e8, false);
  s = ship(st.p, st.v, { destinationId: 'moon',
    returnToEarth: true, guidancePhase: 'return-transfer' });
  pr = run(s, 20, 5, [earth, moonFar], { p: earth.p, v: earth.v });
  assert.equal(pr.guidancePhase, 'return-transfer');
  assert.equal(pr.usedDeltaVMps, 0);
  /* Near apoapsis the perigee-drop burn fires and hands to
   * return-coast once perigee is inside the corridor. */
  st = transferState(raT * 0.99, false);
  s = ship(st.p, st.v, { destinationId: 'moon',
    returnToEarth: true, guidancePhase: 'return-transfer' });
  pr = run(s, 200, 5, [earth, moonFar], { p: earth.p, v: earth.v });
  assert.ok(pr.usedDeltaVMps > 1, 'apoapsis burn flown ' + pr.usedDeltaVMps);
  assert.equal(pr.guidancePhase, 'return-coast');
});

test('1 transfer abort near Moon hands to TEI wait', () => {
  const moon = { id: 'moon', p: [384400000, 0, 0], v: [0, 1022, 0],
    mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
  /* Inbound hyperbolic Moon approach, 50 Mm out. */
  const s = ship([384400000 - 5e7, 0, 0], [800, 900, 0],
    { destinationId: 'moon', returnToEarth: true,
      guidancePhase: 'return-transfer' });
  const pr = run(s, 5, 5, [earth, moon], { p: earth.p, v: earth.v });
  assert.equal(pr.guidancePhase, 'return-wait');
});

/* Heliocentric Mars-distance geometry, +y prograde pole. */
const vcE = Math.sqrt(muS / AU), vcMars = Math.sqrt(muS / (1.52 * AU));
function marsScene(earthP, earthV) {
  const earthH = { id: 'earth', p: earthP, v: earthV, mu: muE, radius: RE };
  const moonH = { id: 'moon', p: [earthP[0] + 384400000, 0, earthP[2]],
    v: earthV, mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
  const marsH = { id: 'mars', p: [0, 0, 1.52 * AU], v: [vcMars, 0, 0],
    mu: P.bodies.mars[1], radius: P.bodies.mars[0] };
  return { pts: [earthH, moonH, marsH], target: { p: earthP, v: earthV } };
}

test('1 Mars cruise return waits for window, burns in window', () => {
  /* Bad phase (Earth 90 deg ahead): priced window is ~420 d
   * out; guidance coasts, burns nothing, plan is sane. */
  let scene = marsScene([AU, 0, 0], [0, 0, -vcE]);
  let s = ship([2e9, 0, 1.52 * AU], [vcMars, 0, 0],
    { destinationId: 'mars', returnToEarth: true,
      guidancePhase: 'mars-cruise' });
  let pr = run(s, 10, 60, scene.pts, scene.target);
  assert.equal(pr.guidancePhase, 'return-mars');
  assert.equal(pr.usedDeltaVMps, 0, 'no burn into a bad window');
  const departD = (pr._retMarsDepartAt - s.elapsed) / 86400;
  assert.ok(departD > 300 && departD < 600, 'window priced ' + departD);
  assert.ok(pr._retMarsVinfArrMps < 4000,
    'arrival v-inf sane ' + pr._retMarsVinfArrMps);
  assert.ok((pr._retMarsArrivalAt - pr._retMarsDepartAt) / 86400 > 140);
  /* In-window geometry (Earth ~75 deg behind): Lambert
   * departure burn fires at once, ~2.6 km/s priced. */
  const th = -165 * Math.PI / 180;
  scene = marsScene([AU * Math.cos(th), 0, -AU * Math.sin(th)],
    [-Math.sin(th) * vcE, 0, -Math.cos(th) * vcE]);
  s = ship([2e9, 0, 1.52 * AU], [vcMars, 0, 0],
    { destinationId: 'mars', returnToEarth: true,
      guidancePhase: 'mars-cruise' });
  pr = run(s, 100, 60, scene.pts, scene.target);
  assert.equal(pr.guidancePhase, 'return-mars');
  assert.ok(pr.usedDeltaVMps > 100, 'departure burn ' + pr.usedDeltaVMps);
  assert.ok(pr._retMarsCorrDv > 1500 && pr._retMarsCorrDv < 3500,
    'priced dv ' + pr._retMarsCorrDv);
  assert.ok(pr._retMarsVinfArrMps < 4000);
});

test('1 Mars orbit return waits for window, escapes in window; Earth vicinity hands off', () => {
  /* deep-local-90: escaping on return press and waiting
   * heliocentric threw away the Oberth burn and the
   * window search then deferred departure indefinitely
   * (end-to-end proof). Bad-window geometry now waits in
   * Mars orbit with a latched priced plan, burning
   * nothing but periapsis maintenance. */
  const scene = marsScene([AU, 0, 0], [0, 0, -vcE]);
  const marsH = scene.pts[2];
  const muMars = P.bodies.mars[1], RM = P.bodies.mars[0];
  const rM = RM + 400000, vcM = Math.sqrt(muMars / rM);
  const s = ship([marsH.p[0] + rM, 0, marsH.p[2]],
    [marsH.v[0], 0, vcM],
    { destinationId: 'mars', returnToEarth: true,
      guidancePhase: 'mars-orbit' });
  const pr = run(s, 50, 10, scene.pts, scene.target);
  assert.equal(pr.guidancePhase, 'return-mars');
  assert.equal(pr.usedDeltaVMps, 0, 'waits in orbit, no escape burn');
  assert.ok(pr._retMarsDepartAt > 100 * 86400,
    'window priced ' + pr._retMarsDepartAt / 86400);
  assert.ok(pr._retMarsArrivalAt > pr._retMarsDepartAt);
  /* In-window geometry: escape burn fires prograde. */
  const th = -165 * Math.PI / 180;
  const scene2 = marsScene([AU * Math.cos(th), 0, -AU * Math.sin(th)],
    [-Math.sin(th) * vcE, 0, -Math.cos(th) * vcE]);
  const mars2 = scene2.pts[2];
  const s3 = ship([mars2.p[0] + rM, 0, mars2.p[2]],
    [mars2.v[0], 0, vcM],
    { destinationId: 'mars', returnToEarth: true,
      guidancePhase: 'mars-orbit' });
  const pr3 = run(s3, 200, 10, scene2.pts, scene2.target);
  assert.equal(pr3.guidancePhase, 'return-mars');
  assert.ok(pr3.usedDeltaVMps > 5, 'escape burn ' + pr3.usedDeltaVMps);
  /* Earth vicinity, hyperbolic entry perigee: return-coast.
   * Bound Earth orbit: return-deorbit. */
  const rE = RE + 2e7;
  const vHyp = Math.sqrt(2 * muE / rE + 3000 ** 2);
  let s2 = ship([rE, 0, 0], [-vHyp * 0.98, vHyp * 0.2, 0],
    { destinationId: 'earth', returnToEarth: true,
      guidancePhase: 'return-mars' });
  /* deep-local-90 final perigee trim (capped 200 m/s)
   * flies first, then hands to return-coast. */
  let pr2 = s2.propulsion;
  for (let i = 0; i < 2000 &&
       pr2.guidancePhase === 'return-mars'; i++)
    pr2 = run(s2, 1, 5, [earth, moonFar],
      { p: earth.p, v: earth.v });
  assert.ok(pr2.usedDeltaVMps > 0 && pr2.usedDeltaVMps <= 210,
    'trim capped ' + pr2.usedDeltaVMps);
  assert.ok(['return-coast', 'earth-entry'].includes(pr2.guidancePhase),
    'hands off ' + pr2.guidancePhase);
  const rB = RE + 400000, vcB = Math.sqrt(muE / rB);
  s2 = ship([rB, 0, 0], [0, vcB, 0],
    { destinationId: 'earth', returnToEarth: true,
      guidancePhase: 'return-mars' });
  pr2 = run(s2, 3, 5, [earth, moonFar], { p: earth.p, v: earth.v });
  assert.equal(pr2.guidancePhase, 'return-deorbit');
});

test('2 TEI re-click rebases wait/correction timers, ages preserved', () => {
  const oldElapsed = 40 * 86400;
  const oldProp = { guidancePhase: 'return-wait',
    _retWaitSince: oldElapsed - 13 * 86400,
    _retFirstWait: oldElapsed - 20 * 86400,
    _retCorrAt: oldElapsed - 3600,
    _retCheckAt: oldElapsed - 7200,
    _retFutureCheckedAt: oldElapsed - 40000,
    _retMarsCorrAt: oldElapsed - 5 * 86400,
    _retMarsArrivalAt: oldElapsed + 200 * 86400,
    _retMarsDepartAt: oldElapsed + 10 * 86400,
    _retMarsCorrBurning: true, _retMarsCorrDvVec: [10, 0, 0],
    _retIncDeg: 12.5 };
  /* Retarget copy: keep-list deletes the wait timers, then the
   * rebase restores them into the reset elapsed frame. */
  const prop = { guidancePhase: 'return-wait' };
  P.rebaseReturnTimers(prop, oldProp, oldElapsed);
  assert.equal(0 - prop._retWaitSince, 13 * 86400, 'resonance age kept');
  assert.equal(0 - prop._retFirstWait, 20 * 86400, 'stuck age kept');
  assert.equal(0 - prop._retCorrAt, 3600, 'correction cadence kept');
  assert.equal(0 - prop._retCheckAt, 7200);
  assert.equal(prop._retMarsArrivalAt, 200 * 86400);
  assert.equal(prop._retMarsDepartAt, 10 * 86400);
  assert.equal(prop._retMarsCorrBurning, true);
  assert.deepEqual(prop._retMarsCorrDvVec, [10, 0, 0]);
  assert.notEqual(prop._retMarsCorrDvVec, oldProp._retMarsCorrDvVec);
  assert.match(app, /rebaseReturnTimers\?\.\\?\(initial\.propulsion,old\.state\.propulsion,old\.state\.elapsed\)/);
});

test('3 separation-watch single predicate at every handoff site', () => {
  const m = app.match(/function lcSeparationHandoffReady\(st,snap\)\{[\s\S]*?\n\}/);
  const h = app.match(/function lcDragonSepEpoch\(st,snap\)\{[\s\S]*?\n\}/);
  assert.ok(m && h, 'predicate + epoch helper present');
  const ready = new Function('qaMode', 'window',
    h[0] + m[0] + ';return lcSeparationHandoffReady;'); /* deep-local-113 */
  const snap = (t, extra) => Object.assign(
    { phase: 'dragon-coast', t }, extra);
  const on = ready(false, { __lcContinueArmed: true });
  assert.equal(on({ dragonSepT: 100, t: 120 }, snap(120)), false,
    'watch not elapsed');
  assert.equal(on({ dragonSepT: 100, t: 130 }, snap(130)), true);
  assert.equal(on({ dragonSepT: 100, t: 135 }, snap(120)), true,
    'launch clock through clip counts');
  const missed = { t: 10 };
  assert.equal(on(missed, snap(10)), false,
    'deep-local-113 missed event: epoch derived, watch starts, no bypass');
  assert.equal(on(missed, snap(40)), true, 'derived watch elapses: no deadlock');
  const off = ready(false, { __lcContinueArmed: false });
  assert.equal(off({ dragonSepT: 0, t: 100 }, snap(100)), false,
    'continue disarmed');
  assert.equal(off({ dragonSepT: 0, t: 100 },
    snap(100, { escape: true })), false,
    'deep-local-108 escape never orbit-handoffs, auto return instead');
  assert.equal(ready(true, { __lcContinueArmed: true })(
    { dragonSepT: 0, t: 100 }, snap(100)), false, 'qa excluded');
  assert.equal(on({ dragonSepT: 0, t: 100 },
    { phase: 'orbit', t: 100 }), false);
  /* All three handoff sites route through the predicate; the
   * done retry previously skipped the watch entirely. */
  const sites = app.match(/lcSeparationHandoffReady\(st,/g) || [];
  assert.ok(sites.length >= 3, 'handoff sites ' + sites.length);
  assert.doesNotMatch(app,
    /st\.snap\?\.phase==='dragon-coast'&&!st\.handedOff&&!st\.handoffStaging&&!qaMode/);
});

test('3 terminal-count identity capture, stale cues disarmed', () => {
  assert.match(app, /launchState\.identity=Object\.freeze\(\{vehicle:launchState\.vehicle,/);
  assert.match(app, /var _id=st\.identity\|\|st;/);
  assert.match(app, /var _fuelPlan=lcFuelPlan\(_id\.declaredDragonFuel,_id\.payloadKg,_id\.missionDestination,_id\.heatShield,_id\.spacecraftId\);/);
  assert.match(app, /dragonFuelKg:_fuelPlan\.fuelKg,dragonOnboardKg:_fuelPlan\.onboardKg,dragonKitKg:_fuelPlan\.kitKg,/); /* deep-local-122 abort split */
  assert.doesNotMatch(app,
    /dragonMassKg:lcFuelPlan\(lcNumInput\('lcDragonFuel'/);
  assert.match(app, /if\(launchState!==preparingLaunch\)return; \/\* deep-local-89 stale cue/);
  assert.match(app, /st\.identity=Object\.freeze\(\{\.\.\.st\.identity,vehicle\}\)/);
  assert.match(app, /launchState\.identity=Object\.freeze\(\{\.\.\.launchState\.identity,declaredDragonFuel:plan\.declaredKg/);
});

function flyToPhase(phase, cmd) {
  const mission = Falcon.createMission();
  let snap = mission.snapshot(), guard = 0;
  while (snap.phase !== phase && guard++ < 20000 && !mission.done)
    snap = mission.step(0.1);
  assert.equal(snap.phase, phase, 'reached ' + phase);
  const receipt = cmd ? mission.command(cmd) : null;
  return { mission, snap, receipt };
}

test('3 manual stage sep/ses-coast expedites, prelaunch ignored', () => {
  let r = flyToPhase('sep-coast', { stage: true });
  assert.equal(r.receipt.applied.stage, true);
  assert.match(r.receipt.warnings.join(' '), /separation now/);
  for (let i = 0; i < 5; i++) r.snap = r.mission.step(0.1);
  assert.equal(r.snap.phase, 'ses-coast');
  const sep = r.mission.events.find((e) => e.type === 'sep');
  const meco = r.mission.events.find((e) => e.type === 'meco');
  assert.ok(sep.t - meco.t < 1, `sep expedited ${sep.t - meco.t}s`);
  r = flyToPhase('ses-coast', { stage: true });
  assert.equal(r.receipt.applied.stage, true);
  assert.match(r.receipt.warnings.join(' '), /ignition now/);
  for (let i = 0; i < 5; i++) r.snap = r.mission.step(0.1);
  assert.equal(r.snap.phase, 'ascent-s2');
  const pre = Falcon.createMission().command({ stage: true });
  assert.equal(pre.applied.stage, undefined);
  assert.match(pre.warnings.join(' '), /ignored/);
});

test('3 abort separation distinct: orbit separates, ascent escapes', () => {
  let r = flyToPhase('orbit', { abort: true, dragonEscape: true });
  assert.equal(r.receipt.applied.abort, true);
  for (let i = 0; i < 5; i++) r.snap = r.mission.step(0.1);
  assert.equal(r.snap.phase, 'dragon-coast');
  assert.ok(!r.snap.escape, 'orbit abort is separation, not escape burn');
  const sep = r.mission.events.find((e) => e.type === 'dragonsep');
  assert.ok(sep && sep.abortReturn, 'abort separation event');
  const mission = Falcon.createMission();
  let snap;
  for (let i = 0; i < 600; i++) snap = mission.step(0.1);
  assert.equal(snap.phase, 'ascent-s1');
  mission.command({ abort: true, dragonEscape: true });
  snap = mission.step(0.1);
  assert.equal(snap.phase, 'dragon-escape');
  assert.ok(snap.escape, 'ascent abort is the escape burn');
  /* Manual stage in ascent-s2 is SECO, not abort separation. */
  r = flyToPhase('ascent-s2', { stage: true });
  assert.equal(r.receipt.applied.stage, true);
  assert.equal(r.mission.snapshot().phase, 'orbit');
  assert.ok(!r.mission.events.some((e) => e.type === 'dragonsep'));
});
