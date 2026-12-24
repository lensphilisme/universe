import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Owner bug 2026-12-14: "when reaching orbit it directly transfer to
 * observation orbit view... although i launch heavy booster i still
 * cant go to moon it stays in orbit".
 *
 * Root causes pinned here:
 * 1. Insufficient (or default-zero) declared fuel silently retargeted
 *    Earth and parked forever; warning lived only in small status text.
 * 2. The transfer step loop capped applied warp ~1,200x near Earth
 *    (3,600 sim-s/frame, 120 substeps, ds=0.5 s), so even a proven
 *    46-sim-day Moon departure looked parked at any requested warp.
 * 3. Guidance phase / next-burn state was nowhere visible.
 *
 * Fix contract: warn-and-allow departure attempt with any declared
 * fuel; empty declaration parks loudly with the requested destination
 * retained (declaring fuel then arms departure); proven-substep fast
 * path; guidance phase label + report fields + phase-change event. */

const ctx = vm.createContext({ console });
ctx.window = ctx; ctx.self = ctx;
vm.runInContext(readFileSync('lib/three.min.js', 'utf8'), ctx);
vm.runInContext(readFileSync('universe-physics.js', 'utf8'), ctx);
vm.runInContext(readFileSync('universe-state.js', 'utf8'), ctx); /* deep-local-65 S store */
const T = ctx.THREE;
const app = readFileSync('app.js', 'utf8');
const start = app.indexOf('function lcMinimumDepartureDv(');
const end = app.indexOf('function startLaunch()', start);
assert.ok(start >= 0 && end > start);
let handoff;
Object.assign(ctx, {
  D2R: Math.PI / 180,
  S: (() => { const S = ctx.UniverseState.create({ simMs: 200000 }); S.flight.physicalTransfer = { chase: true }; return S; })(),
  canonicalBodyOrientation: () => new T.Quaternion(),
  physicalBody: (id, ms) => id === 'moon' ? [1e11 + 384400000, ms * 30, 0] : [1e11, ms * 30, 0],
  UniverseRealism: { BODIES: { earth: { radiusKm: 6371 } } },
  lcSetMsg: () => {},
  startPhysicalTransfer: (target, opts) => { handoff = { target, ...opts }; return true; },
  exitLaunch: () => {}, skyReturnAll: () => {},
  document: { body: { classList: { remove() {} } }, getElementById: () => ({ title: '', click() {} }) },
});
vm.runInContext(app.slice(start, end), ctx);
const snap = (dragonMassKg) => ({
  phase: 'dragon-coast', t: 100, position: [6571000, 0, 0],
  velocity: [0, 7800, 0], altitude: 200000,
  orbit: { periapsisAltitude: 195000 }, dragonMassKg,
});

test('proven Heavy Moon settings depart: target moon, no parking', () => {
  // Heavy, Moon orbit, capsule 12,519 kg, lunar shield, 27,500 kg
  // declared on the pad -> flown 37,530 kg (PR #18/#20 proof).
  assert.equal(ctx.lcContinueDragon({
    done: true, snap: snap(37530), missionDestination: 'moon',
    declaredDragonFuel: 27500, heatShield: 'lunar', launchEpoch: 100000,
  }), true);
  assert.equal(handoff.target, 'moon');
  assert.equal(handoff.parking, false);
  assert.equal(handoff.fromLaunch, true);
  assert.equal(handoff.requestedDestination, 'moon');
  assert.equal(handoff.flightState.propulsion.fuelKg, 27500);
  assert.equal(handoff.flightState.propulsion.dryKg, 10030);
});

test('insufficient fuel attempts departure, never silently parks', () => {
  // The owner's screenshot flight: 500 kg declared, Moon selected.
  assert.equal(ctx.lcContinueDragon({
    done: true, snap: snap(12519), missionDestination: 'moon',
    declaredDragonFuel: 500, launchEpoch: 100000,
  }), true);
  assert.equal(handoff.target, 'moon');
  assert.equal(handoff.parking, false);
  assert.match(ctx.S.flight.physicalTransfer.departureWarning, /departure attempted/);
});

test('empty declaration parks loudly, destination retained', () => {
  assert.equal(ctx.lcContinueDragon({
    done: true, snap: snap(12519), missionDestination: 'moon',
    declaredDragonFuel: 0, launchEpoch: 100000,
  }), true);
  assert.equal(handoff.target, 'earth');
  assert.equal(handoff.parking, true);
  assert.equal(handoff.requestedDestination, 'moon');
  assert.match(ctx.S.flight.physicalTransfer.departureWarning,
    /no declared maneuver fuel.*Declare maneuver fuel to depart/);
});

test('Earth-orbit destination parks correctly, no warning', () => {
  ctx.S.flight.physicalTransfer.departureWarning = null;
  assert.equal(ctx.lcContinueDragon({
    done: true, snap: snap(12519), missionDestination: 'earth',
    declaredDragonFuel: 0, launchEpoch: 100000,
  }), true);
  assert.equal(handoff.target, 'earth');
  assert.equal(handoff.parking, true);
  assert.equal(ctx.S.flight.physicalTransfer.departureWarning, null);
});

test('guidance phase label names the next burn / wait', () => {
  const ls = app.indexOf('function physicalGuidanceLabel(');
  const le = app.indexOf('function startPhysicalTransfer(', ls);
  assert.ok(ls >= 0 && le > ls);
  vm.runInContext(app.slice(ls, le), ctx);
  const label = (phase, extra = {}) =>
    ctx.physicalGuidanceLabel({ to: 'moon', state: { propulsion: { guidancePhase: phase } }, ...extra });
  assert.equal(label('departure'), 'Departure burns — apoapsis 0 / 100,000 km · plane ?° · Δv used 0 m/s · real Draco thrust — warp ×86400 to watch days pass');
  assert.match(label('departure', {state:{propulsion:{guidancePhase:'departure',
    _departureProgress:{targetApoKm:115000, planeDeg:1}}}}), /115,000 km/);
  assert.match(label('lunar-orbit', {state:{propulsion:{guidancePhase:'lunar-orbit',
    _captureTeiPrice:{availDvMps:178.1, teiNeedMps:273.9}}}}), /178 m\/s left .*274 m\/s before corrections/);
  assert.match(label('phasing'), /aligning plane and timing for Moon window/);
  assert.equal(label('final'), 'Final departure burn to Moon');
  assert.equal(label('lunar-orbit'), 'Lunar orbit captured');
  assert.match(label('return-wait'), /waiting for Earth return window/);
  assert.equal(
    ctx.physicalGuidanceLabel({ to: 'earth', parking: true, requestedDestination: 'moon', state: { propulsion: {} } }),
    'Earth parking orbit — moon departure not armed (no declared fuel)');
});

test('step loop fast path: proven substeps, warp no longer capped ~1,200x', () => {
  const m = app.match(/const PT_FAST=\{budgetCap:(\d+),substeps:(\d+),dsNearEarth:(\d+),dsNearMoon:(\d+),dsFar:(\d+),pointsRefreshS:(\d+)\}/);
  assert.ok(m, 'PT_FAST constants present');
  const [, budgetCap, substeps, dsNearEarth, dsNearMoon, dsFar] = m.map(Number);
  // Headless-proven substeps (tests/heavy-moon-departure.test.mjs).
  assert.equal(dsNearEarth, 20); /* deep-local-6 */
  assert.equal(dsNearMoon, 10);
  assert.equal(dsFar, 60);
  // At 20 fps phone rate and 1 d/s requested, near-Earth applied warp
  // was min(4320, 120*0.5)*20 = 1,200x. Now min(4320, 480*5)*20 =
  // 48,000x near Earth (40x), and full requested warp once phasing
  // (ds=60: 72 substeps cover the whole frame budget).
  const applied = Math.min(86400 / 20, substeps * dsNearEarth) * 20;
  assert.equal(applied, 86400); /* deep-local-6 full 1d/s near Earth */
  assert.ok(budgetCap >= 86400);
  // Fast path excludes deorbit/lander/return-entry fine integration.
  assert.match(app, /const _RETURN_FAST_PHASES=\['return-wait','return-tei-armed','return-deorbit','return-coast','return-transfer','return-mars'\]/); assert.match(app, /const fast=!!\(state\.propulsion&&!f\.deorbit&&!state\.lander&&gp!=='earth-entry'&&\(!state\.returnVehicle\|\|_RETURN_FAST_PHASES\.includes\(gp\)\)&&\(gp\.indexOf\('return-'\)!==0\|\|_RETURN_FAST_PHASES\.includes\(gp\)\)\)/); /* deep-local-41/75 hoisted phases, return coast fast, earth-entry fine */
  // ds=60 phasing coast skipped the final-burn window at 1 d/s in
  // emulation (phasing forever, day 100); guidance phases cap ds=10,
  // after which 10k and 1 d/s warps fly identical trajectories to
  // lunar capture (day 46.8, 1,346 kg left, proven settings).
  assert.match(app, /_FAST_DS_PHASES=\['phasing','final','rephase'\]/); assert.match(app, /fast&&_FAST_DS_PHASES\.includes\(state\.propulsion\?\.guidancePhase\)\?10:fast&&state\.propulsion\?\.guidancePhase==='departure'\?20:Infinity/); /* deep-local-6/75 hoisted */
});

test('no silent refusal gates remain; top-up arms departure', () => {
  assert.ok(!app.includes('available<lcMinimumDepartureDv(s.p,s.v,to,simMs))return false') &&
    !app.includes('available<lcMinimumDepartureDv(s.p,s.v,to,S.clock.simMs))return false'), /* deep-local-65 clock in S */
    'insufficient-fuel silent refusal removed');
  assert.match(app, /startPhysicalTransfer\(f\.requestedDestination,\{\}\)/,
    'declaring fuel in parking arms the requested departure');
  assert.match(app, /universe-flight-phase/,
    'phase-change event dispatched for walkthrough/HUD');
  assert.match(app, /guidancePhase:S\.flight\.physicalTransfer\.state\.propulsion\?\.guidancePhase/,
    'report exposes guidance phase');
  assert.match(app, /fromLaunch:!!\(opts\.fromLaunch\|\|old\?\.fromLaunch\)/,
    'Simulation flight identity survives retargeting');
});

test('mission clock continuous: one state, elapsed since ignition, no offset', () => {
  /* deep-local-154: T+ is state.elapsed itself. The state object
   * created at ignition is the object guidance steps; retarget
   * preserves it. No missionElapsedOffset conversion remains. */
  assert.match(app, /function lcSyncFlightState\(st,snap\)/);
  assert.match(app, /flightState:liveState/);
  assert.match(app, /initial=opts\.flightState/);
  assert.match(app, /initial=old\.state/);
  assert.match(app, /const met=Math\.max\(0,state\.elapsed\)/);
  assert.doesNotMatch(app, /missionElapsedOffset/);
  assert.doesNotMatch(app, /buildHandoff|launchHandoff/);
});
